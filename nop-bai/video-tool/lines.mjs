// Voiceover script v3. `cap` is the on-screen line (karaoke-highlighted word by word); `tts` only where pronunciation needs help.
export const LINES = [
  // Intro card
  { id: 'i1', cap: 'Đây là Ariadne: tra một mã, thấy ngay giao dịch gãy ở đâu, và đội nào xử lý.', tts: 'Đây là A ri át nê: tra một mã, thấy ngay giao dịch gãy ở đâu, và đội nào xử lý.' },
  // Problem
  { id: 'h1', cap: 'Khách gọi lên: tiền đã trừ, mà hóa đơn vẫn chưa thanh toán.' },
  { id: 'h2', cap: 'Giao dịch đang kẹt ở đâu? Và đội nào phải xử lý?' },
  { id: 'p1', cap: 'Ở MoMo, một giao dịch đi qua rất nhiều dịch vụ, của nhiều đội khác nhau.', tts: 'Ở Mô Mô, một giao dịch đi qua rất nhiều dịch vụ, của nhiều đội khác nhau.' },
  { id: 'p2', cap: 'Khi có sự cố, chăm sóc khách hàng phải hỏi lần lượt từng đội. Khách thì chờ, tin báo thì dễ gửi nhầm chỗ.' },
  { id: 'p3', cap: 'Ariadne ghép mọi bước thành một hành trình, để ai cũng thấy giao dịch đang ở đâu.', tts: 'A ri át nê ghép mọi bước thành một hành trình, để ai cũng thấy giao dịch đang ở đâu.' },
  // Search
  { id: 's1', cap: 'Có thể tra theo mã khách hàng, mã giao dịch, hay mã hành trình. Ở đây, ta dùng mã khách hàng.' },
  { id: 's2', cap: 'Một lần tìm, ba giao dịch gần nhất hiện ra, kèm trạng thái rõ ràng.' },
  // Case 1 · stuck
  { id: 'k1', cap: 'Mở giao dịch đang kẹt.' },
  { id: 'k2', cap: 'Ngay trên cùng, Ariadne đã kết luận: kẹt tại bước Gạch nợ.', tts: 'Ngay trên cùng, A ri át nê đã kết luận: kẹt tại bước Gạch nợ.' },
  { id: 'k3', cap: 'Tiền của khách đã bị trừ, và nhiều khả năng sự cố nằm ở phía điện lực.' },
  { id: 'k4', cap: 'Có thêm 23 ca gãy cùng chỗ trong 15 phút: đây là sự cố chung, không phải lỗi riêng của một khách.' },
  { id: 'k5', cap: 'Nhìn sơ đồ là hiểu: các bước trước đều ổn, chỉ riêng Gạch nợ có vấn đề.' },
  { id: 'k5b', cap: 'Chú thích giải thích từng màu: thành công, lỗi, đang kẹt hay đang chạy.' },
  { id: 'k6', cap: 'Bấm Xem bước. Bước này đã chạy gần hai phút, trong khi cam kết chỉ 30 giây.' },
  { id: 'k7', cap: 'Cùng lúc, bạn biết ngay đội phụ trách, người trực, và kênh liên hệ.' },
  { id: 'k7b', cap: 'Thời gian từng bước so với cam kết: thanh đỏ là đã vượt hạn.' },
  { id: 'k8', cap: 'Với Soạn tin, tin báo cho đúng đội đã được viết sẵn. Chỉ việc gửi.' },
  { id: 'k9', cap: 'Kèm luôn tin trả lời khách, đúng thông tin, không cần đoán.' },
  // Case 2 · partial
  { id: 'q1', cap: 'Giao dịch thứ hai: khách thanh toán ba hóa đơn cùng lúc.' },
  { id: 'q2', cap: 'Hai hóa đơn thành công. Hóa đơn nước bị từ chối, và 420 nghìn đã tự hoàn về Túi Thần Tài.' },
  { id: 'q3', cap: 'Phần hoàn tiền ưu đãi chạy thành một hành trình con, và cũng đã xong.' },
  { id: 'q4', cap: 'Kết luận rõ ràng: không cần xử lý thêm. Chăm sóc khách hàng trả lời khách ngay.' },
  // Case 3 · operator
  { id: 'o1', cap: 'Với người vận hành, Ariadne còn cho thấy vì sao một giao dịch chậm.', tts: 'Với người vận hành, A ri át nê còn cho thấy vì sao một giao dịch chậm.' },
  { id: 'o2', cap: 'Giao dịch này mất gần năm phút ở bước chờ xác nhận.' },
  { id: 'o3', cap: 'Hệ thống đã hỏi lại đối tác ba lần. Hai lần đầu, đối tác chưa có kết quả.' },
  { id: 'o4', cap: 'Lần thứ ba thành công, vẫn trong cam kết. Không cần lục nhật ký, không cần hỏi qua lại.' },
  // Catalog
  { id: 'c1', cap: 'Phía sau là Catalog: bản vẽ của từng luồng, theo từng phiên bản.', tts: 'Phía sau là Ca ta lốc: bản vẽ của từng luồng, theo từng phiên bản.' },
  { id: 'c2', cap: 'Mỗi bước thuộc dịch vụ nào, đội nào, cam kết bao lâu, đều nằm ở một chỗ.' },
  { id: 'c3', cap: 'Các đội chỉ cần gửi một sự kiện cho bước của mình. Ariadne tự ghép thành hành trình.', tts: 'Các đội chỉ cần gửi một sự kiện cho bước của mình. A ri át nê tự ghép thành hành trình.' },
  { id: 'c4', cap: 'Trang Team cho biết mỗi đội phụ trách dịch vụ nào, kênh trực ở đâu, và ai là người liên hệ.' },
  { id: 'c5', cap: 'Trang Service cho biết mỗi dịch vụ do đội nào lo, và đã gắn SDK hay chưa.', tts: 'Trang Service cho biết mỗi dịch vụ do đội nào lo, và đã gắn ét đi cây hay chưa.' },
  // Outro
  { id: 'e1', cap: 'Tra một mã. Biết gãy ở đâu. Báo đúng đội.' },
  { id: 'e2', cap: 'Ariadne: lần theo sợi chỉ của mỗi giao dịch.', tts: 'A ri át nê: lần theo sợi chỉ của mỗi giao dịch.' },
];
