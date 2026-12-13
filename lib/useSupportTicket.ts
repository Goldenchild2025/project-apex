'use client';

import { useRef, useState } from 'react';
import { supabase, supabaseConfigured } from './supabaseClient';

export function useSupportTicket() {
  const [ticketSubmitted, setTicketSubmitted] = useState(false);
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketError, setTicketError] = useState('');
  const inFlight = useRef(false);

  async function submitTicket(fields: { name: string; email: string; category: string; message: string }) {
    if (inFlight.current) return;

    const name = fields.name.trim();
    const email = fields.email.trim();
    const category = fields.category.trim();
    const message = fields.message.trim();
    if (!name || !email || !category || !message) {
      setTicketError('Enter your name, email, category, and message.');
      return;
    }

    setTicketError('');
    inFlight.current = true;
    setTicketSubmitting(true);
    try {
      if (!supabaseConfigured) throw new Error('Support database unavailable');
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.from('support_tickets').insert({
        user_id: session?.user.id ?? null,
        name,
        email,
        category,
        message,
      });

      if (error) throw error;
      setTicketSubmitted(true);
    } catch {
      setTicketError('Your ticket could not be saved. Your message is still here. Please try again.');
    } finally {
      inFlight.current = false;
      setTicketSubmitting(false);
    }
  }

  return { ticketSubmitted, setTicketSubmitted, ticketSubmitting, ticketError, submitTicket };
}
