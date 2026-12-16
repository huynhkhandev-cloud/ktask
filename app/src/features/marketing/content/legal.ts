export interface LegalSection {
  readonly heading: string
  readonly paragraphs: readonly string[]
}

export interface LegalDocument {
  readonly title: string
  readonly updated: string
  readonly intro: string
  readonly sections: readonly LegalSection[]
}

/** Draft text. Have it reviewed against the operator's legal details before ad traffic. */
export const TERMS: LegalDocument = {
  title: 'Điều khoản sử dụng',
  updated: '14/12/2026',
  intro:
    'Khi tạo tài khoản hoặc sử dụng Ktask, bạn đồng ý với các điều khoản dưới đây. Ktask do Kworks vận hành.',
  sections: [
    {
      heading: '1. Tài khoản',
      paragraphs: [
        'Bạn cung cấp thông tin chính xác khi đăng ký và chịu trách nhiệm giữ an toàn cho thông tin đăng nhập của mình. Hãy báo cho chúng tôi ngay khi nghi ngờ tài khoản bị truy cập trái phép.',
        'Bạn có thể đăng nhập bằng email hoặc bằng tài khoản Google, GitHub. Chủ workspace chịu trách nhiệm về những người được mời vào workspace của mình.',
      ],
    },
    {
      heading: '2. Dữ liệu của bạn',
      paragraphs: [
        'Dữ liệu bạn tạo ra trong Ktask, như dự án, công việc, tệp đính kèm và tài liệu, thuộc về bạn hoặc tổ chức của bạn. Chúng tôi chỉ dùng dữ liệu đó để cung cấp dịch vụ cho bạn.',
        'Bạn có thể yêu cầu xuất hoặc xoá dữ liệu của mình bằng cách liên hệ với chúng tôi. Khi workspace bị xoá, dữ liệu được xoá theo Chính sách bảo mật.',
      ],
    },
    {
      heading: '3. Sử dụng hợp lệ',
      paragraphs: [
        'Bạn không dùng Ktask để lưu trữ hoặc phát tán nội dung vi phạm pháp luật, tấn công hay gây ảnh hưởng tới người dùng khác, hoặc cố truy cập dữ liệu không thuộc về mình.',
        'Chúng tôi có thể tạm khoá tài khoản vi phạm nghiêm trọng điều khoản này và sẽ thông báo lý do khi có thể.',
      ],
    },
    {
      heading: '4. Gói dịch vụ và thanh toán',
      paragraphs: [
        'Ktask có gói miễn phí và các gói trả phí tính theo số thành viên. Giá và giới hạn của từng gói được công bố tại trang Bảng giá.',
        'Thanh toán thực hiện bằng chuyển khoản ngân hàng. Khi gói hết hạn, workspace quay về giới hạn của gói miễn phí và dữ liệu của bạn vẫn được giữ.',
      ],
    },
    {
      heading: '5. Giới hạn trách nhiệm',
      paragraphs: [
        'Chúng tôi nỗ lực giữ dịch vụ ổn định nhưng không cam kết dịch vụ không bao giờ gián đoạn. Trong phạm vi pháp luật cho phép, trách nhiệm của chúng tôi giới hạn ở số tiền bạn đã trả cho dịch vụ trong 12 tháng gần nhất.',
      ],
    },
    {
      heading: '6. Thay đổi điều khoản',
      paragraphs: [
        'Chúng tôi có thể cập nhật điều khoản này. Với thay đổi quan trọng, chúng tôi sẽ thông báo trước khi áp dụng. Việc tiếp tục sử dụng sau đó nghĩa là bạn chấp nhận điều khoản mới.',
      ],
    },
  ],
}

export const PRIVACY: LegalDocument = {
  title: 'Chính sách bảo mật',
  updated: '14/12/2026',
  intro:
    'Chính sách này giải thích Ktask thu thập dữ liệu nào, dùng vào việc gì và bạn kiểm soát dữ liệu của mình ra sao.',
  sections: [
    {
      heading: '1. Dữ liệu chúng tôi thu thập',
      paragraphs: [
        'Thông tin tài khoản: tên, tên đăng nhập, địa chỉ email và ảnh đại diện. Nếu bạn đăng nhập bằng Google hoặc GitHub, chúng tôi nhận các thông tin cơ bản do nhà cung cấp đó chia sẻ.',
        'Nội dung bạn tạo: dự án, công việc, bình luận, tệp đính kèm và tài liệu wiki.',
        'Dữ liệu kỹ thuật: địa chỉ IP, loại trình duyệt và nhật ký hoạt động, dùng để bảo mật và khắc phục sự cố.',
        'Dữ liệu thanh toán: số tiền, nội dung chuyển khoản và thời điểm giao dịch. Chúng tôi không lưu thông tin thẻ.',
      ],
    },
    {
      heading: '2. Chúng tôi dùng dữ liệu vào việc gì',
      paragraphs: [
        'Cung cấp và vận hành dịch vụ, gửi thông báo và email liên quan tới công việc của bạn, xử lý thanh toán, bảo vệ hệ thống khỏi lạm dụng và cải thiện sản phẩm.',
        'Chúng tôi không bán dữ liệu của bạn cho bên thứ ba.',
      ],
    },
    {
      heading: '3. Cookie',
      paragraphs: [
        'Ktask dùng cookie phiên để giữ bạn đăng nhập, đây là cookie cần thiết cho hoạt động của dịch vụ. Lựa chọn ngôn ngữ và giao diện sáng hoặc tối được lưu ngay trên trình duyệt của bạn. Hiện chúng tôi không dùng cookie quảng cáo.',
      ],
    },
    {
      heading: '4. Chia sẻ dữ liệu',
      paragraphs: [
        'Chúng tôi chỉ chia sẻ dữ liệu với nhà cung cấp hạ tầng và dịch vụ cần thiết để vận hành, như lưu trữ, gửi email và xử lý thanh toán, theo cam kết bảo mật phù hợp. Chúng tôi cũng có thể cung cấp dữ liệu khi pháp luật yêu cầu.',
      ],
    },
    {
      heading: '5. Lưu trữ và bảo mật',
      paragraphs: [
        'Dữ liệu được truyền qua kết nối mã hoá HTTPS. Truy cập vào dữ liệu của mỗi workspace được giới hạn theo vai trò của từng thành viên.',
        'Dữ liệu được giữ trong thời gian tài khoản còn hoạt động. Khi bạn yêu cầu xoá, chúng tôi xoá dữ liệu trong thời gian hợp lý, trừ phần pháp luật yêu cầu phải giữ.',
      ],
    },
    {
      heading: '6. Quyền của bạn',
      paragraphs: [
        'Bạn có quyền xem và chỉnh sửa thông tin cá nhân trong phần Cài đặt, đồng thời có thể yêu cầu xuất hoặc xoá dữ liệu bằng cách liên hệ với chúng tôi. Bạn có thể rút lại sự đồng ý bất cứ lúc nào.',
      ],
    },
    {
      heading: '7. Thay đổi chính sách',
      paragraphs: [
        'Khi chính sách thay đổi, chúng tôi cập nhật ngày ở đầu trang này và thông báo với những thay đổi quan trọng.',
      ],
    },
  ],
}
