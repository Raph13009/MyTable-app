import type { SupabaseClient } from '@supabase/supabase-js'
import { stripChefFacingNotes } from '@/lib/manualReassign'

export async function insertBookingNotesAsFirstMessage(
  supabase: SupabaseClient,
  conversationId: string,
  clientEmail: string,
  notes: string | null | undefined
): Promise<void> {
  const content = stripChefFacingNotes(notes)
  if (!content) return

  const { error } = await supabase.from('messages').insert({
    conversation_id: conversationId,
    sender_email: clientEmail.toLowerCase().trim(),
    content,
  } as any)

  if (error) {
    console.error('[bookingConversation] Error inserting notes as first message:', error)
  }
}
