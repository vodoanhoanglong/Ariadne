import { copyText } from "../lib/format";
import { useToast } from "../lib/hooks";
import { Icon } from "./Icon";

/**
 * Mã dùng khi setup (khai báo catalog, gắn SDK, gửi event). Viền nét đứt để không lẫn với tên hay team.
 * Bấm để copy. `label` hiện nhãn nhỏ phía trước (dùng trên mobile hoặc trong khối chi tiết).
 */
export function SetupCode({ code, what, label }: { code: string; what: string; label?: string }) {
  const toast = useToast();
  return (
    <span className="setup-code">
      {label !== undefined ? <span className="crow-k">{label}</span> : null}
      <button
        type="button"
        onClick={async () => toast((await copyText(code)) ? `Đã copy mã ${code}` : code)}
        title={`Mã ${what} dùng khi khai báo catalog và gắn SDK. Bấm để copy.`}
      >
        <code>{code}</code>
        <Icon name="copy" size={12} />
      </button>
    </span>
  );
}
