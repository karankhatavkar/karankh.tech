import type { CSSProperties } from "react";

import { floors } from "@/app/data/rfp";
import { cn } from "@/lib/utils";
import styles from "./storey-stack.module.css";

const faces = [
  styles.top,
  styles.front,
  styles.back,
  styles.left,
  styles.right,
];

/** Which floor a row of the write-up is talking about, as a small solid. */
export function StoreyStack({
  floor,
  className,
}: {
  floor: number;
  className?: string;
}) {
  return (
    <div aria-hidden className={cn(styles.stack, className)}>
      <div className={styles.model}>
        {floors.map(({ code }, i) => (
          <div
            key={code}
            className={styles.slab}
            data-active={i === floor || undefined}
            style={{ "--i": i } as CSSProperties}
          >
            {faces.map((face) => (
              <span key={face} className={cn(styles.face, face)} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
