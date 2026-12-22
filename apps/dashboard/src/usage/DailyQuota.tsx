import { MetricCard } from "@staleco/sdr-components";
import { type UsageSnapshot, formatNumber } from "./model";

interface DailyQuotaProps {
  quota?: Pick<UsageSnapshot["quota"], "used" | "limit" | "reset">;
  mobile: boolean;
}

export function DailyQuota({ quota, mobile }: DailyQuotaProps) {
  const limit =
    quota &&
    (mobile && quota.limit >= 1000 && quota.limit % 1000 === 0
      ? `${quota.limit / 1000}k`
      : formatNumber(quota.limit));
  const reset = mobile ? quota?.reset.replace(/^(in |daily at )| · .*$/g, "") : quota?.reset;
  return (
    <MetricCard
      treatment="ledger"
      label="Daily Quota"
      value={quota ? formatNumber(quota.used) : "—"}
      unit={quota && `/ ${limit}`}
      meter={quota && { value: quota.used, max: quota.limit }}
      detail={quota ? `Resets ${reset}` : "Unavailable"}
    />
  );
}
