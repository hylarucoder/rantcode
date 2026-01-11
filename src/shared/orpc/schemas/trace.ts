import { z } from 'zod'

/**
 * Trace Read Input Schema - for reading and parsing trace files
 */
export const traceReadInputSchema = z.object({
  path: z.string(),
  base: z.string().optional(),
  vaultId: z.string().optional()
})

export type TraceReadInput = z.infer<typeof traceReadInputSchema>
