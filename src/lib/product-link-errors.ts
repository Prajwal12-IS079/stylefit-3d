// Keep provider details server-side while explaining the recovery to the visitor.
export function productLinkError(status: number, body: string): string {
  let detail = body;
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object") {
      const fields = parsed as Record<string, unknown>;
      detail = [fields["error"], fields["message"], fields["type"]]
        .filter((value) => typeof value === "string").join(" ");
    }
  } catch { /* Non-JSON provider errors still need a useful recovery. */ }
  if (/do not support this site|unsupported[_ ](?:site|website)|website is not supported/i.test(detail)) {
    return "This website doesn't allow product-link imports through Firecrawl. Try a link from another shop, or save the clothing photo and upload it using Browse image.";
  }
  if (/credit limit reached/i.test(detail)) {
    return "A workspace credit limit stopped this import. Ask the workspace admin to raise the limit, or upload a photo using Browse image.";
  }
  if (status === 402 && /payment_required|not enough credits/i.test(detail)) {
    return "There aren't enough workspace credits for this import. A workspace owner can check Plans & credits, or you can upload a photo using Browse image.";
  }
  if (status === 402) {
    return "The product-link service couldn't cover this request right now. You can still upload a photo using Browse image.";
  }
  if (status === 401 || status === 403) {
    return "The product-link service rejected this request. The workspace owner needs to check the Firecrawl connection. You can still upload a photo using Browse image.";
  }
  return "We couldn't open that page. Check the link, try another shop, or upload a photo using Browse image.";
}