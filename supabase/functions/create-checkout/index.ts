import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import Stripe from "https://esm.sh/stripe@12.0.0?target=deno&no-check"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') as string, {
  httpClient: Stripe.createFetchHttpClient(),
})

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { user_id, email } = await req.json()

   
    if (!user_id) {
      throw new Error("No user_id provided. metadata will be empty!");
    }

    console.log(`Creating session for user: ${user_id}`);

    const session = await stripe.checkout.sessions.create({
      customer_email: email,
      line_items: [
        { 
         
          price: 'price_1TDn7nDFnXaXGAlizJTvBYXz', 
          quantity: 1 
        }
      ],
      mode: 'subscription',
      
      metadata: {
        supabase_user_id: user_id, 
      },
      success_url: `${req.headers.get('origin')}/dashboard?status=success`,
      cancel_url: `${req.headers.get('origin')}/dashboard?status=cancelled`,
    })

    return new Response(
      JSON.stringify({ url: session.url }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error) {
    console.error("Stripe Session Error:", error.message);
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})