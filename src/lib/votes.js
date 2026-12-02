import { supabase } from "./supabase";

// Adds the logged-in user's vote to a complaint.
// Returns { error } where error.code === "23505" means "already voted".
export async function castVote(complaintId) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { error: { message: "Please login first" } };
  const { error } = await supabase
    .from("complaint_votes")
    .insert({ complaint_id: complaintId, user_id: session.user.id });
  return { error };
}
