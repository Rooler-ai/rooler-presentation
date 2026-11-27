/** Display label of a member: the full name, else first + last, else the email. */
export const memberLabel = (member: {
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email: string;
}): string => {
  const full = member.full_name?.trim();
  if (full) return full;
  const joined = [member.first_name, member.last_name].filter(Boolean).join(" ").trim();
  return joined || member.email;
};
