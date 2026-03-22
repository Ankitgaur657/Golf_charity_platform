import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import Stripe from "https://esm.sh/stripe@12.18.0?target=deno"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.21.0'

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') as string, {
  httpClient: Stripe.createFetchHttpClient(),
})

serve(async (req) => {
  const signature = req.headers.get('stripe-signature')
  
  if (!signature) {
    return new Response("No signature provided", { status: 400 })
  }

  try {
  
    const body = await req.text() 

    const event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      Deno.env.get('STRIPE_WEBHOOK_SIGNING_SECRET') as string
    )

    console.log(`🔔 Event Received: ${event.type}`)

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object
      const userId = session.metadata?.supabase_user_id
      
      console.log(`👤 Attempting to upgrade User: ${userId}`)

      if (!userId) throw new Error("No user_id found in metadata")

      const supabaseAdmin = createClient(
        Deno.env.get('SUPABASE_URL') as string,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') as string
      )

      const { data, error } = await supabaseAdmin
        .from('profiles')
        .update({ subscription_tier: 'pro' })
        .eq('id', userId)
        .select()

      if (error) {
        console.error(`❌ Database Update Error: ${error.message}`)
        throw error
      }
      
      console.log(`✅ Success! User ${userId} is now PRO.`)
    }

    return new Response(JSON.stringify({ received: true }), { status: 200 })
  } catch (err) {
    console.error(`⚠️ Webhook Error: ${err.message}`)
    return new Response(`Error: ${err.message}`, { status: 400 })
  }
})