'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionResult } from '@/lib/action-result'

function parseMonetaryValue(val: FormDataEntryValue | null): number {
  if (!val) return 0
  const normalized = String(val).trim().replace(',', '.')
  const num = parseFloat(normalized)
  return isNaN(num) || num < 0 ? 0 : num
}

function parseSafeDate(val: FormDataEntryValue | null): Date {
  if (!val) return new Date()
  const str = String(val).trim()
  if (!str) return new Date()
  const parsed = new Date(`${str}T12:00:00.000Z`)
  return isNaN(parsed.getTime()) ? new Date() : parsed
}

function computeExpirationDate(from: Date, lifespanMonths: number): Date {
  const lifespan = lifespanMonths > 0 ? lifespanMonths : 6
  const expirationDate = new Date(from)
  expirationDate.setMonth(expirationDate.getMonth() + lifespan)
  return expirationDate
}

function appendNote(existing: string | null, label: string, extra?: string): string | undefined {
  const text = extra?.trim()
  if (!text) return undefined
  return existing ? `${existing} | ${label}: ${text}` : text
}

function revalidateAssignmentViews(employeeId?: string, equipmentId?: string) {
  revalidatePath('/assignments')
  revalidatePath('/inventory')
  revalidatePath('/reports')
  revalidatePath('/')
  if (employeeId) revalidatePath(`/employees/${employeeId}`)
  if (equipmentId) revalidatePath(`/inventory/${equipmentId}`)
}

export async function createEmployee(formData: FormData) {
  const name = (formData.get('name') as string)?.trim()
  const role = (formData.get('role') as string)?.trim() || 'Colaborador'
  const department = (formData.get('department') as string)?.trim() || 'Geral'

  if (!name) {
    throw new Error('O nome do colaborador é obrigatório.')
  }

  await prisma.employee.create({
    data: { name, role, department }
  })

  revalidatePath('/employees')
  redirect('/employees')
}

export async function createEquipment(formData: FormData) {
  const description = (formData.get('description') as string)?.trim()
  const ca = (formData.get('ca') as string)?.trim() || null
  const type = (formData.get('type') as string)?.trim() || 'EPI'
  const idealStock = Math.max(0, parseInt(formData.get('idealStock') as string) || 0)
  const currentStock = Math.max(0, parseInt(formData.get('currentStock') as string) || 0)
  const unitValue = parseMonetaryValue(formData.get('unitValue'))
  const lifespanMonths = Math.max(0, parseInt(formData.get('lifespanMonths') as string) || 0)
  const replacementCriteria = (formData.get('replacementCriteria') as string)?.trim() || null

  if (!description) {
    throw new Error('A descrição do EPI é obrigatória.')
  }

  await prisma.$transaction(async (tx) => {
    const eq = await tx.equipment.create({
      data: {
        description,
        ca,
        type,
        idealStock,
        currentStock,
        unitValue,
        lifespanMonths,
        replacementCriteria
      }
    })

    if (currentStock > 0) {
      await tx.stockTransaction.create({
        data: {
          equipmentId: eq.id,
          quantity: currentStock,
          unitValue,
          type: 'ENTRADA',
          date: new Date()
        }
      })
    }
  })

  revalidatePath('/inventory')
  revalidatePath('/reports')
  revalidatePath('/')
  redirect('/inventory')
}

export async function createStockEntry(formData: FormData) {
  const equipmentId = (formData.get('equipmentId') as string)?.trim()
  const quantity = parseInt(formData.get('quantity') as string) || 0
  const unitValue = parseMonetaryValue(formData.get('unitValue'))
  const date = parseSafeDate(formData.get('date'))

  if (!equipmentId) throw new Error('Selecione um EPI para registrar a entrada.')
  if (quantity <= 0) throw new Error('A quantidade deve ser maior que zero.')

  await prisma.$transaction([
    prisma.stockTransaction.create({
      data: {
        equipmentId,
        quantity,
        unitValue,
        type: 'ENTRADA',
        date,
      }
    }),
    prisma.equipment.update({
      where: { id: equipmentId },
      data: {
        currentStock: { increment: quantity },
        ...(unitValue > 0 ? { unitValue } : {})
      }
    })
  ])

  revalidatePath('/inventory')
  revalidatePath('/reports')
  revalidatePath('/')
  redirect('/reports')
}

async function deleteStockTransactionOrThrow(id: string) {
  const transaction = await prisma.stockTransaction.findUnique({
    where: { id },
    include: { equipment: true }
  })
  if (!transaction) throw new Error('Esta movimentação não existe mais (talvez já tenha sido estornada).')

  // Devoluções e entregas estão ligadas a uma entrega de colaborador; estornar só
  // o estoque deixaria a entrega com status errado. Só compras podem ser estornadas.
  if (transaction.type !== 'ENTRADA') {
    throw new Error('Só entradas de compra podem ser estornadas aqui. Devoluções e entregas são registros do colaborador.')
  }

  await prisma.$transaction(async (tx) => {
    // Decremento atômico: falha se o saldo já foi usado em entregas
    const updated = await tx.equipment.updateMany({
      where: { id: transaction.equipmentId, currentStock: { gte: transaction.quantity } },
      data: { currentStock: { decrement: transaction.quantity } }
    })
    if (updated.count === 0) {
      throw new Error(
        `Não é possível estornar: o estoque atual (${transaction.equipment.currentStock}) é menor que a quantidade da entrada (${transaction.quantity}). Parte dela já foi entregue.`
      )
    }
    await tx.stockTransaction.delete({ where: { id } })
  })

  revalidatePath('/inventory')
  revalidatePath('/reports')
  revalidatePath('/')
}

export async function createAssignment(formData: FormData) {
  const employeeId = (formData.get('employeeId') as string)?.trim()
  const equipmentId = (formData.get('equipmentId') as string)?.trim()
  const notes = (formData.get('notes') as string)?.trim() || null

  if (!employeeId) throw new Error('Selecione um colaborador.')
  if (!equipmentId) throw new Error('Selecione um EPI.')

  const assignedDate = new Date()

  await prisma.$transaction(async (tx) => {
    // 1. Fetch equipment and verify existence
    const equipment = await tx.equipment.findUnique({
      where: { id: equipmentId }
    })

    if (!equipment || !equipment.isActive) {
      throw new Error('EPI não encontrado ou inativo.')
    }

    const employee = await tx.employee.findUnique({ where: { id: employeeId }, select: { isActive: true } })
    if (!employee || !employee.isActive) {
      throw new Error('Colaborador não encontrado ou excluído.')
    }

    // 2. Concurrency-safe atomic stock decrement
    const updatedStock = await tx.equipment.updateMany({
      where: {
        id: equipmentId,
        currentStock: { gt: 0 }
      },
      data: {
        currentStock: { decrement: 1 }
      }
    })

    if (updatedStock.count === 0) {
      throw new Error('Estoque insuficiente para este EPI (item esgotado no momento).')
    }

    // 3. Calculate safe expiration date
    const expirationDate = computeExpirationDate(assignedDate, equipment.lifespanMonths)

    // 4. Create the assignment
    await tx.assignment.create({
      data: {
        employeeId,
        equipmentId,
        assignedDate,
        expirationDate,
        notes,
        status: 'ACTIVE'
      }
    })

    // 5. Record the stock exit transaction
    await tx.stockTransaction.create({
      data: {
        equipmentId,
        quantity: -1,
        unitValue: equipment.unitValue,
        type: 'SAIDA',
        date: assignedDate
      }
    })
  })

  revalidatePath('/assignments')
  revalidatePath('/inventory')
  revalidatePath(`/inventory/${equipmentId}`)
  revalidatePath(`/employees/${employeeId}`)
  revalidatePath('/reports')
  revalidatePath('/')
  redirect('/assignments')
}

export async function deleteEmployee(id: string) {
  const activeAssignments = await prisma.assignment.count({
    where: { employeeId: id, status: 'ACTIVE' }
  })

  if (activeAssignments > 0) {
    throw new Error('Não é possível excluir um colaborador com EPIs ativos. Dê baixa/devolução nos EPIs primeiro.')
  }

  // Soft delete
  await prisma.employee.update({
    where: { id },
    data: { isActive: false }
  })

  revalidatePath('/employees')
  redirect('/employees')
}

export async function updateEquipment(id: string, formData: FormData) {
  const description = (formData.get('description') as string)?.trim()
  const ca = (formData.get('ca') as string)?.trim() || null
  const type = (formData.get('type') as string)?.trim() || 'EPI'
  const idealStock = Math.max(0, parseInt(formData.get('idealStock') as string) || 0)
  const currentStock = Math.max(0, parseInt(formData.get('currentStock') as string) || 0)
  const unitValue = parseMonetaryValue(formData.get('unitValue'))
  const lifespanMonths = Math.max(0, parseInt(formData.get('lifespanMonths') as string) || 0)
  const replacementCriteria = (formData.get('replacementCriteria') as string)?.trim() || null

  if (!description) {
    throw new Error('A descrição do EPI é obrigatória.')
  }

  // Saldo que a pessoa viu ao abrir o formulário. Aplicamos só a DIFERENÇA,
  // assim entregas feitas enquanto o formulário estava aberto não são perdidas.
  const originalRaw = formData.get('originalStock')
  const originalStock = originalRaw === null ? null : parseInt(String(originalRaw))

  await prisma.$transaction(async (tx) => {
    const current = await tx.equipment.findUnique({ where: { id }, select: { currentStock: true } })
    if (!current) throw new Error('EPI não encontrado.')

    const delta = originalStock === null || isNaN(originalStock)
      ? currentStock - current.currentStock
      : currentStock - originalStock
    const newStock = Math.max(0, current.currentStock + delta)
    const appliedDelta = newStock - current.currentStock

    await tx.equipment.update({
      where: { id },
      data: {
        description,
        ca,
        type,
        idealStock,
        currentStock: newStock,
        unitValue,
        lifespanMonths,
        replacementCriteria
      }
    })

    // Ajuste manual fica registrado (não entra nos totais de compras/entregas)
    if (appliedDelta !== 0) {
      await tx.stockTransaction.create({
        data: { equipmentId: id, quantity: appliedDelta, unitValue, type: 'AJUSTE', date: new Date() }
      })
    }
  })

  revalidatePath('/inventory')
  revalidatePath(`/inventory/${id}`)
  revalidatePath('/')
  redirect('/inventory')
}

async function returnAssignmentOrThrow(
  assignmentId: string,
  reason: string,
  notes?: string
) {
  const returnDate = new Date()
  const finalReason = reason?.trim() || 'Devolução ao estoque'

  return await prisma.$transaction(async (tx) => {
    // 1. Fetch assignment to inspect and verify
    const assignment = await tx.assignment.findUnique({
      where: { id: assignmentId },
      include: { equipment: true }
    })

    if (!assignment) {
      throw new Error('Entrega não encontrada.')
    }

    // 2. Concurrency check: only update if status is currently ACTIVE
    const updateResult = await tx.assignment.updateMany({
      where: {
        id: assignmentId,
        status: 'ACTIVE'
      },
      data: {
        status: 'RETURNED',
        returnDate,
        returnReason: finalReason,
        ...(notes?.trim()
          ? {
              notes: assignment.notes
                ? `${assignment.notes} | Obs devolução: ${notes.trim()}`
                : notes.trim()
            }
          : {})
      }
    })

    if (updateResult.count === 0) {
      throw new Error('Esta entrega já foi devolvida ou não está mais ativa.')
    }

    // 3. Increment stock of the equipment
    await tx.equipment.update({
      where: { id: assignment.equipmentId },
      data: {
        currentStock: { increment: 1 }
      }
    })

    // 4. Create stock transaction for audit trail and reports
    await tx.stockTransaction.create({
      data: {
        equipmentId: assignment.equipmentId,
        quantity: 1,
        unitValue: assignment.equipment?.unitValue ?? 0,
        type: 'DEVOLUCAO',
        date: returnDate
      }
    })

    return { success: true, employeeId: assignment.employeeId, equipmentId: assignment.equipmentId }
  }).then((res) => {
    revalidateAssignmentViews(res.employeeId, res.equipmentId)
    return { success: true }
  })
}

/**
 * Descarta um EPI em posse do colaborador (vencido, danificado, extraviado...).
 * Diferente da devolução, o item NÃO volta ao estoque.
 * Opcionalmente já entrega uma unidade nova do mesmo EPI (substituição),
 * tudo na mesma transação: se faltar estoque para a troca, nada é gravado.
 */
async function discardAssignmentOrThrow(
  assignmentId: string,
  reason: string,
  notes?: string,
  replace: boolean = false
) {
  const discardDate = new Date()
  const finalReason = reason?.trim() || 'Descarte'

  const result = await prisma.$transaction(async (tx) => {
    const assignment = await tx.assignment.findUnique({
      where: { id: assignmentId },
      include: { equipment: true }
    })

    if (!assignment) {
      throw new Error('Entrega não encontrada.')
    }

    // Só altera se ainda estiver ATIVO (evita descarte duplo em cliques simultâneos)
    const updateResult = await tx.assignment.updateMany({
      where: { id: assignmentId, status: 'ACTIVE' },
      data: {
        status: 'DISCARDED',
        returnDate: discardDate,
        returnReason: finalReason,
        ...(notes?.trim()
          ? { notes: appendNote(assignment.notes, 'Obs descarte', notes) }
          : {})
      }
    })

    if (updateResult.count === 0) {
      throw new Error('Este EPI já foi devolvido ou descartado.')
    }

    if (replace) {
      if (!assignment.equipment.isActive) {
        throw new Error('Este EPI está inativo no cadastro e não pode ser entregue novamente.')
      }

      const updatedStock = await tx.equipment.updateMany({
        where: { id: assignment.equipmentId, currentStock: { gt: 0 } },
        data: { currentStock: { decrement: 1 } }
      })

      if (updatedStock.count === 0) {
        throw new Error('Sem estoque para a substituição. Desmarque "Entregar um novo" ou registre uma entrada de estoque primeiro.')
      }

      await tx.assignment.create({
        data: {
          employeeId: assignment.employeeId,
          equipmentId: assignment.equipmentId,
          assignedDate: discardDate,
          expirationDate: computeExpirationDate(discardDate, assignment.equipment.lifespanMonths),
          notes: `Substituição do EPI descartado (${finalReason})`,
          status: 'ACTIVE'
        }
      })

      await tx.stockTransaction.create({
        data: {
          equipmentId: assignment.equipmentId,
          quantity: -1,
          unitValue: assignment.equipment.unitValue,
          type: 'SAIDA',
          date: discardDate
        }
      })
    }

    return { employeeId: assignment.employeeId, equipmentId: assignment.equipmentId }
  })

  revalidateAssignmentViews(result.employeeId, result.equipmentId)
  return { success: true, replaced: replace }
}

export async function deleteEquipment(id: string) {
  const activeAssignments = await prisma.assignment.count({
    where: { equipmentId: id, status: 'ACTIVE' }
  })

  if (activeAssignments > 0) {
    throw new Error('Não é possível excluir um EPI que possui entregas ativas. Dê baixa/devolução nos EPIs primeiro.')
  }

  // Soft delete the equipment
  await prisma.equipment.update({
    where: { id },
    data: { isActive: false }
  })

  revalidatePath('/inventory')
  redirect('/inventory')
}

// ---------------------------------------------------------------------------
// Em produção o Next.js oculta a mensagem de erros lançados por server actions
// ("An error occurred in the Server Components render"). As ações chamadas
// pelos modais devolvem o erro como valor para o usuário ver o motivo real.
// ---------------------------------------------------------------------------
function toActionError(err: unknown, fallback: string): ActionResult {
  console.error(err)
  return { ok: false, error: err instanceof Error && err.message ? err.message : fallback }
}

export async function returnAssignment(assignmentId: string, reason: string, notes?: string): Promise<ActionResult> {
  try {
    await returnAssignmentOrThrow(assignmentId, reason, notes)
    return { ok: true }
  } catch (err) {
    return toActionError(err, 'Não foi possível registrar a devolução. Tente novamente.')
  }
}

export async function discardAssignment(
  assignmentId: string,
  reason: string,
  notes?: string,
  replace: boolean = false
): Promise<ActionResult> {
  try {
    await discardAssignmentOrThrow(assignmentId, reason, notes, replace)
    return { ok: true }
  } catch (err) {
    return toActionError(err, 'Não foi possível registrar o descarte. Tente novamente.')
  }
}

export async function deleteStockTransaction(id: string): Promise<ActionResult> {
  try {
    await deleteStockTransactionOrThrow(id)
    return { ok: true }
  } catch (err) {
    return toActionError(err, 'Não foi possível estornar esta entrada. Tente novamente.')
  }
}
