import { X } from 'lucide-react';
import type { SizeChartRow } from '../lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  rows: SizeChartRow[];
}

export function SizeChartModal({ open, onClose, rows }: Props) {
  if (!open) return null;

  const displayRows: SizeChartRow[] =
    rows.length > 0
      ? rows
      : [
          { size: 'S', height_range: '150–158 cm', weight_range: '42–48 kg', bust_range: '80–84 cm', waist_range: '62–66 cm', hip_range: '86–90 cm' },
          { size: 'M', height_range: '155–165 cm', weight_range: '49–55 kg', bust_range: '85–89 cm', waist_range: '67–71 cm', hip_range: '91–95 cm' },
          { size: 'L', height_range: '160–170 cm', weight_range: '56–62 kg', bust_range: '90–95 cm', waist_range: '72–77 cm', hip_range: '96–101 cm' },
        ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1917]/50 backdrop-blur-[2px] p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[#FAF8F5] border border-[#E7E2DA] p-5 shadow-xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E7E2DA]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A7B56] font-medium">LINH STUDIO</p>
            <h3 className="font-serif-brand text-2xl font-semibold text-[#1C1917]">Bảng Hướng Dẫn Chọn Size</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng size"
            className="h-9 w-9 rounded-full border border-[#E7E2DA] flex items-center justify-center text-[#1C1917] hover:bg-[#E7E2DA]/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#57534E]">
          Thông số chọn trang phục tham khảo theo phom thiết kế tiêu chuẩn của LINH STUDIO. Nếu số đo của bạn nằm giữa hai size, vui lòng ưu tiên chọn size lớn hơn để mặc thoải mái.
        </p>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[#E7E2DA] bg-white">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#E7E2DA] text-[#1C1917]">
                <th className="py-2.5 px-3 font-semibold">Size</th>
                <th className="py-2.5 px-2.5 font-semibold">Chiều cao</th>
                <th className="py-2.5 px-2.5 font-semibold">Cân nặng</th>
                <th className="py-2.5 px-2.5 font-semibold">Vòng ngực</th>
                <th className="py-2.5 px-2.5 font-semibold">Vòng eo</th>
                <th className="py-2.5 px-2.5 font-semibold">Vòng mông</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E2DA]">
              {displayRows.map((row) => (
                <tr key={row.size} className="text-[#1C1917]">
                  <td className="py-2.5 px-3 font-semibold text-[#9A7B56]">{row.size}</td>
                  <td className="py-2.5 px-2.5 whitespace-nowrap">{row.height_range}</td>
                  <td className="py-2.5 px-2.5 whitespace-nowrap">{row.weight_range}</td>
                  <td className="py-2.5 px-2.5 whitespace-nowrap">{row.bust_range}</td>
                  <td className="py-2.5 px-2.5 whitespace-nowrap">{row.waist_range}</td>
                  <td className="py-2.5 px-2.5 whitespace-nowrap">{row.hip_range}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-[11px] text-[#78716C]">
          Hỗ trợ đổi size/màu trong vòng 7 ngày kể từ khi nhận hàng với sản phẩm còn nguyên tem mác.
        </p>
      </div>
    </div>
  );
}
