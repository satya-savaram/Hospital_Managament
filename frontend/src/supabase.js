import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://ntszhkbizpbljzjjuzxp.supabase.co'  // From dashboard
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im50c3poa2JpenBibGp6amp1enhwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU4OTQ0ODQsImV4cCI6MjA4MTQ3MDQ4NH0.jLS9J1pvNIkTglZvLWOA8wSePSHHmAFoNfANgyq69Lc'                     // From dashboard

export const supabase = createClient(supabaseUrl, supabaseKey)
