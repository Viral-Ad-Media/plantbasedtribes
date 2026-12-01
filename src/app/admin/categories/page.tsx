import { TermsScreen } from "../_components/terms";
export const metadata = { title: "Categories" };
export default async function Page({ searchParams }: { searchParams: Promise<{ message?: string; error?: string; s?: string }> }) {
  return <TermsScreen kind="category" msg={await searchParams} />;
}
