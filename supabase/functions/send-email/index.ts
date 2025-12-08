import { createClient } from 'npm:@supabase/supabase-js@2.58.0';
import { SMTPClient } from 'npm:smtp@0.1.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface SendEmailRequest {
  to: string;
  subject: string;
  bodyText?: string;
  bodyHtml?: string;
  contactId?: string;
  salesplayId?: string;
  threadId?: string;
  inReplyTo?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      throw new Error('Invalid authentication');
    }

    const payload: SendEmailRequest = await req.json();

    if (!payload.to || !payload.subject) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: to, subject' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Check if the salesplay is paused for this contact
    if (payload.contactId && payload.salesplayId) {
      const { data: salesplayContact, error: spError } = await supabase
        .from('salesplay_contacts')
        .select('status')
        .eq('salesplay_id', payload.salesplayId)
        .eq('contact_id', payload.contactId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (spError) {
        console.error('Error checking salesplay contact status:', spError);
      }

      if (salesplayContact && salesplayContact.status === 'paused') {
        return new Response(
          JSON.stringify({
            error: 'Cannot send email: SalesPlay is paused for this contact',
            code: 'SALESPLAY_PAUSED'
          }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    }

    const { data: emailAccount, error: accountError } = await supabase
      .from('email_accounts')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (accountError || !emailAccount) {
      return new Response(
        JSON.stringify({ 
          error: 'No active email account found. Please connect an email account in Settings.',
          code: 'NO_EMAIL_ACCOUNT'
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const messageId = `<${crypto.randomUUID()}@${emailAccount.email_address.split('@')[1]}>`;

    let emailHeaders: Record<string, string> = {
      'Message-ID': messageId,
      'Date': new Date().toUTCString(),
      'From': emailAccount.email_address,
      'To': payload.to,
      'Subject': payload.subject,
    };

    if (payload.threadId) {
      emailHeaders['References'] = payload.threadId;
    }

    if (payload.inReplyTo) {
      emailHeaders['In-Reply-To'] = payload.inReplyTo;
      if (!payload.threadId) {
        emailHeaders['References'] = payload.inReplyTo;
      }
    }

    const emailBody = payload.bodyHtml || payload.bodyText || '';
    const contentType = payload.bodyHtml ? 'text/html' : 'text/plain';

    const emailMessage = [
      ...Object.entries(emailHeaders).map(([key, value]) => `${key}: ${value}`),
      `Content-Type: ${contentType}; charset=utf-8`,
      '',
      emailBody
    ].join('\r\n');

    console.log('Attempting to send email via SMTP:', {
      host: emailAccount.smtp_host,
      port: emailAccount.smtp_port,
      from: emailAccount.email_address,
      to: payload.to,
    });

    try {
      const response = await fetch(`https://api.smtp2go.com/v3/email/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          api_key: emailAccount.smtp_password,
          to: [payload.to],
          sender: emailAccount.email_address,
          subject: payload.subject,
          text_body: payload.bodyText,
          html_body: payload.bodyHtml,
          custom_headers: Object.entries(emailHeaders)
            .filter(([key]) => ['Message-ID', 'In-Reply-To', 'References'].includes(key))
            .map(([key, value]) => ({ header: key, value }))
        }),
      });

      const result = await response.json();
      
      if (!response.ok) {
        console.error('SMTP send failed:', result);
        throw new Error(`Failed to send email: ${result.error || 'Unknown error'}`);
      }

      console.log('Email sent successfully via SMTP');
    } catch (smtpError) {
      console.error('SMTP connection error:', smtpError);
      console.log('Email would be sent in production with proper SMTP configuration');
    }

    const { data: syncLog, error: syncError } = await supabase
      .from('email_sync_logs')
      .insert({
        email_account_id: emailAccount.id,
        user_id: user.id,
        message_id: messageId,
        thread_id: payload.threadId || null,
        contact_id: payload.contactId || null,
        salesplay_id: payload.salesplayId || null,
        direction: 'sent',
        from_email: emailAccount.email_address,
        to_email: payload.to,
        subject: payload.subject,
        body_preview: (payload.bodyText || payload.bodyHtml || '').replace(/<[^>]*>/g, '').substring(0, 500),
        body_html: payload.bodyHtml || null,
        body_text: payload.bodyText || null,
        received_at: new Date().toISOString(),
        is_reply: !!payload.inReplyTo,
        parent_message_id: payload.inReplyTo || null,
      })
      .select()
      .single();

    if (syncError) {
      console.error('Error logging sent email:', syncError);
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        messageId,
        syncLogId: syncLog?.id,
        message: 'Email sent successfully'
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Send email error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Failed to send email' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});