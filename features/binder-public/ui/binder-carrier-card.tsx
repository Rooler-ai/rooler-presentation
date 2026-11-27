import type { AppFleetBindersSchemasBindersPublicCarrier } from "@/shared/api/generated/models";
import { IconPhone } from "@/shared/ui/icons";
import { PublicCard } from "@/shared/ui/public-page";

import { carrierNumbers, telHref } from "../lib/officer-view";

/** Who operates the truck: name, address, USDOT / MC and the 24-hour safety line to call. */
export function BinderCarrierCard({
  carrier,
}: {
  carrier: AppFleetBindersSchemasBindersPublicCarrier;
}) {
  const numbers = carrierNumbers(carrier);
  const phoneHref = telHref(carrier.safety_line);

  return (
    <PublicCard className="flex flex-col gap-3 md:p-5">
      <div className="flex flex-col gap-0.5">
        <p className="text-[13px] leading-4.5 font-medium text-label-tertiary">Carrier</p>
        <h1 className="text-xl leading-6.5 font-semibold break-words text-label">{carrier.name}</h1>
        {carrier.address ? (
          <p className="text-sm leading-5 font-medium text-label-secondary">{carrier.address}</p>
        ) : null}
        {numbers.length > 0 ? (
          <p className="flex flex-wrap gap-x-2 text-sm leading-5 font-medium text-label">
            {numbers.map((number, index) => (
              <span key={number.label} className="whitespace-nowrap">
                {index > 0 ? (
                  <span className="me-2 text-label-tertiary" aria-hidden="true">
                    ·
                  </span>
                ) : null}
                {number.label} <span className="font-mono">{number.value}</span>
              </span>
            ))}
          </p>
        ) : null}
      </div>
      {phoneHref && carrier.safety_line ? (
        <a
          href={phoneHref}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-semibold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <IconPhone className="size-5 shrink-0" aria-hidden="true" />
          <span>
            Safety line, 24 hours · <span className="whitespace-nowrap">{carrier.safety_line}</span>
          </span>
        </a>
      ) : null}
    </PublicCard>
  );
}
