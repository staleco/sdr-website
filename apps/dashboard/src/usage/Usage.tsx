import { RangeSelector, useMediaQuery } from "@staleco/sdr-components";
import { useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { ByKey } from "./ByKey";
import { RequestVolume, SurfaceQuota } from "./Charts";
import { Metrics } from "./Metrics";
import styles from "./Usage.module.css";
import { type Range, type UsageSnapshot, ranges, summarize } from "./model";

const options = ranges.map((value) => ({ label: value.toLowerCase(), value }));

interface UsageProps {
  snapshot: UsageSnapshot | null;
  range?: Range;
  onRangeChange?: (range: Range) => void;
}

export function Usage({ snapshot, range: controlledRange, onRangeChange }: UsageProps) {
  const [internalRange, setInternalRange] = useState<Range>("30D");
  const range = controlledRange ?? internalRange;
  const setRange = onRangeChange ?? setInternalRange;
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  const selected = snapshot?.windows[range];
  const data = selected ? { ...selected, ...summarize(selected) } : null;
  const quota = snapshot?.quota;
  const description = mobile
    ? "Aggregated volume, surface share, and quota."
    : "Aggregated request volume, surface breakdown, and quota headroom.";
  const selector = (
    <RangeSelector
      label="Usage window"
      options={options}
      value={range}
      onChange={setRange}
      disabled={!snapshot}
    />
  );
  return (
    <div className={styles.page}>
      <PageHeader title="Usage" description={description} actions={selector} stackActions />
      <Metrics range={range} data={data} quota={quota} />
      <div className={styles.charts}>
        <RequestVolume range={range} data={data} firstKey={snapshot?.firstKey} />
        <SurfaceQuota data={data} quota={quota} range={range} />
      </div>
      <ByKey data={data} range={range} firstKey={snapshot?.firstKey} />
      <footer className={styles.footer}>
        {mobile
          ? "Aggregated counters only · No query logs."
          : "Aggregated request counters only · No per-request query logs are shown."}
        <span>Window: {range.toLowerCase()} · UTC</span>
      </footer>
    </div>
  );
}
