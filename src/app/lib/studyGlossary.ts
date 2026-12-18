import { resolveContextualTerm } from "../../lib/ai/contextual-translation.ts";

// Original small English–Vietnamese study glossary. It is not a general dictionary.
type Entry = { term: string; meaning: string; note: string; context?: RegExp };
const technical = /\b(?:network|traffic|router|packet|server|firewall|protocol|cybersecurity|connection|encryption|computer|security|authentication)\b/i;
const entries: readonly Entry[] = [
  {term:"firewall",meaning:"tường lửa",note:"Cơ chế kiểm soát lưu lượng mạng theo quy tắc.",context:technical},
  {term:"network",meaning:"mạng",note:"Các thiết bị hoặc hệ thống kết nối để trao đổi dữ liệu.",context:technical},
  {term:"network traffic",meaning:"lưu lượng mạng",note:"Dữ liệu truyền qua mạng."},
  {term:"unauthorized network traffic",meaning:"lưu lượng mạng trái phép",note:"Lưu lượng không được chính sách truy cập cho phép."},
  {term:"unauthorized",meaning:"không được phép / trái phép",note:"Không có quyền hoặc sự cho phép."},
  {term:"router",meaning:"bộ định tuyến",note:"Thiết bị chuyển tiếp gói tin giữa các mạng.",context:technical},
  {term:"packet",meaning:"gói tin",note:"Đơn vị dữ liệu được truyền qua mạng.",context:technical},
  {term:"packets",meaning:"các gói tin",note:"Các đơn vị dữ liệu được truyền qua mạng.",context:technical},
  {term:"server",meaning:"máy chủ",note:"Hệ thống cung cấp dịch vụ hoặc tài nguyên cho máy khách.",context:technical},
  {term:"protocol",meaning:"giao thức",note:"Tập hợp quy tắc giao tiếp giữa các hệ thống.",context:technical},
  {term:"encryption",meaning:"mã hóa",note:"Biến đổi dữ liệu để chỉ bên có khóa phù hợp mới đọc được."},
  {term:"authentication",meaning:"xác thực",note:"Kiểm tra danh tính đã khai báo."},
  {term:"authorization",meaning:"phân quyền / cấp quyền",note:"Xác định hành động hoặc tài nguyên mà một chủ thể được phép sử dụng."},
  {term:"public key",meaning:"khóa công khai",note:"Khóa có thể chia sẻ trong hệ mật mã bất đối xứng."},
  {term:"private key",meaning:"khóa riêng",note:"Khóa bí mật cần được bảo vệ trong hệ mật mã bất đối xứng."},
  {term:"access control",meaning:"kiểm soát truy cập",note:"Giới hạn ai được sử dụng tài nguyên và theo điều kiện nào."},
  {term:"malware",meaning:"phần mềm độc hại",note:"Phần mềm được thiết kế để gây hại hoặc thực hiện hành động trái phép."},
  {term:"vulnerability",meaning:"lỗ hổng / điểm yếu",note:"Điểm yếu có thể bị khai thác.",context:technical},
  {term:"hashing",meaning:"băm",note:"Ánh xạ dữ liệu đầu vào thành giá trị băm.",context:technical},
  {term:"river bank",meaning:"bờ sông",note:"Phần đất nằm dọc theo dòng sông."},
  {term:"bank",meaning:"bờ sông",note:"Trong ngữ cảnh sông ngòi, bank có thể chỉ bờ sông.",context:/\b(?:river|stream|waterway)\b/i},
  {term:"bank",meaning:"ngân hàng",note:"Trong ngữ cảnh tài chính, bank có thể chỉ tổ chức cung cấp dịch vụ ngân hàng.",context:/\b(?:loan|deposit|finance|account|mortgage|interest rate)\b/i},
  {term:"mirror",meaning:"gương",note:"Vật phản xạ ánh sáng; trong kính thiên văn có thể dùng để thu hoặc phản xạ ánh sáng.",context:/\b(?:a|the|this|that)\s+mirror\b|\b(?:telescope|optical|reflection)\b/i},
  {term:"optical instrument",meaning:"dụng cụ quang học",note:"Thiết bị dùng ánh sáng để quan sát hoặc đo đạc."},
  {term:"encrypted",meaning:"được mã hóa",note:"Dữ liệu đã được biến đổi bằng một quy trình mã hóa.",context:/\b(?:file|files|data|message|messages)\b/i},
  {term:"mercury",meaning:"thủy ngân (Hg)",note:"Nguyên tố hóa học Hg.",context:/\b(?:battery|batteries)\b/i},
  {term:"kilopascals",meaning:"kilopascal (kPa)",note:"Đơn vị áp suất; 1 kPa bằng 1000 pascal."},
  {term:"volts",meaning:"vôn (V)",note:"Đơn vị đo hiệu điện thế."},
  {term:"telescope",meaning:"kính thiên văn",note:"Dụng cụ quan sát vật thể ở xa."},
];

export function lookupStudyGlossary(term: string, sentence: string, sourceLanguage: string, targetLanguage: string, nearby: readonly string[] = []): {meaning:string;note:string;evidence?:string} | undefined {
  if (sourceLanguage !== "English" || targetLanguage !== "Vietnamese") return;
  const normalized = term.trim().toLowerCase().replace(/\s+/g," ");
  // Do not infer a glossary sense when the same term has multiple matching contexts.
  const matches = entries.filter(entry => entry.term === normalized && (!entry.context || entry.context.test(sentence)));
  if (matches.length === 1) return {meaning:matches[0].meaning,note:matches[0].note};
  if (matches.length === 0) {
    const contextual = resolveContextualTerm(normalized, nearby);
    if (contextual) return {meaning:contextual.meaning,note:"Nghĩa gợi ý theo ngữ cảnh liền kề, hãy kiểm tra lại.",evidence:contextual.evidence};
  }
}
