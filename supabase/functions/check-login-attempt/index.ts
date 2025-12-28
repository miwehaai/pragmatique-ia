import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface CheckLoginRequest {
  email: string
  success?: boolean
  record?: boolean
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)
    
    const { email, success, record } = await req.json() as CheckLoginRequest

    if (!email) {
      console.error('Email is required')
      return new Response(
        JSON.stringify({ error: 'Email is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const normalizedEmail = email.toLowerCase().trim()
    console.log(`Processing login attempt for: ${normalizedEmail}, record: ${record}, success: ${success}`)

    // If we're just checking, not recording
    if (!record) {
      // Check if login is blocked
      const { data: isBlocked, error: blockError } = await supabase
        .rpc('is_login_blocked', { check_email: normalizedEmail })

      if (blockError) {
        console.error('Error checking block status:', blockError)
        return new Response(
          JSON.stringify({ error: 'Failed to check login status' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      if (isBlocked) {
        // Get remaining lockout time
        const { data: remainingSeconds, error: remainingError } = await supabase
          .rpc('get_lockout_remaining', { check_email: normalizedEmail })

        if (remainingError) {
          console.error('Error getting remaining time:', remainingError)
        }

        const remainingMinutes = Math.ceil((remainingSeconds || 0) / 60)
        console.log(`Login blocked for ${normalizedEmail}, ${remainingMinutes} minutes remaining`)

        return new Response(
          JSON.stringify({ 
            blocked: true, 
            remainingSeconds: remainingSeconds || 0,
            remainingMinutes,
            message: `Compte temporairement bloqué. Réessayez dans ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}.`
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      // Get failed attempts count
      const { count, error: countError } = await supabase
        .from('login_attempts')
        .select('*', { count: 'exact', head: true })
        .eq('email', normalizedEmail)
        .eq('success', false)
        .gte('attempted_at', new Date(Date.now() - 15 * 60 * 1000).toISOString())

      if (countError) {
        console.error('Error counting attempts:', countError)
      }

      const attemptsRemaining = Math.max(0, 5 - (count || 0))
      console.log(`Login allowed for ${normalizedEmail}, ${attemptsRemaining} attempts remaining`)

      return new Response(
        JSON.stringify({ 
          blocked: false, 
          attemptsRemaining 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Recording a login attempt
    const ipAddress = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'unknown'
    
    const { error: insertError } = await supabase
      .from('login_attempts')
      .insert({
        email: normalizedEmail,
        ip_address: ipAddress,
        success: success || false
      })

    if (insertError) {
      console.error('Error recording attempt:', insertError)
      return new Response(
        JSON.stringify({ error: 'Failed to record login attempt' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // If successful login, clean up old attempts for this email
    if (success) {
      console.log(`Successful login for ${normalizedEmail}, cleaning up failed attempts`)
      const { error: deleteError } = await supabase
        .from('login_attempts')
        .delete()
        .eq('email', normalizedEmail)
        .eq('success', false)

      if (deleteError) {
        console.error('Error cleaning up attempts:', deleteError)
      }
    }

    // Cleanup old attempts periodically (1% chance per request)
    if (Math.random() < 0.01) {
      console.log('Running periodic cleanup of old login attempts')
      await supabase.rpc('cleanup_old_login_attempts')
    }

    console.log(`Login attempt recorded: ${normalizedEmail}, success: ${success}`)
    return new Response(
      JSON.stringify({ recorded: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
