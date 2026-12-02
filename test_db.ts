import { createClient } from '@supabase/supabase-js';

const url = "https://puypjywufpbhurhhlcyk.supabase.co";
const key = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB1eXBqeXd1ZnBiaHVyaGhsY3lrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE5NjgwNjEsImV4cCI6MjA3NzU0NDA2MX0.VQ0Hmp0x6UiwPUCZ7STi0j0Wny-JKXzMNwEr5uTllfs";

const supabase = createClient(url, key);

async function check() {
  const { data, error } = await supabase.from('order_items').select('order_id,product_id,product_name,quantity,price').limit(1);
  console.log('Select Result:', data, error);
}

check();
