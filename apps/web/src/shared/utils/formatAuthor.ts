export function formatAuthor(author: string | null | undefined): string {
  if (!author) return "";
  return author
    .split("^")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}
