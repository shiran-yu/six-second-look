import type { NoticeProps } from "./index.ts";

export function Notice({ tone = "plain", title, children }: NoticeProps) {
  return (
    <div
      className={`notice notice--${tone} stack stack--tight`}
      role={tone === "problem" ? "alert" : "status"}
    >
      {title !== undefined && <p className="notice__title">{title}</p>}
      <div>{children}</div>
    </div>
  );
}
