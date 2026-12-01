import { createClient } from "npm:@supabase/supabase-js@2.105.0";
import { createFutureAIHandler } from "./handler.ts";
Deno.serve(
  createFutureAIHandler({ env: (name) => Deno.env.get(name), createClient }),
);
