import { siX } from "simple-icons";
import { BrandMark } from "@/components/ui/brand-mark";

/** X's mark as a component, for the slots that take one (the footer's socials);
 *  drawn by ui's BrandMark. */
export function XMark({ className }: { className?: string }) {
  return <BrandMark icon={siX} className={className} />;
}
