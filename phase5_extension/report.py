"""Build the supplement offline. Keep the original package parts and body bytes."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from xml.sax.saxutils import escape
import json,sys,struct,re
root=Path('results/phase5_extension')
def read(name):return json.loads((root/(name+'.json')).read_text())
summary=read('benchmark_summary')
def fmt(v,p=0):return f'{v:,.{p}f}'.translate(str.maketrans(',.','.,'))
def m2(v):return fmt(v/1e6,3)
def text(s,mode='body'):
 header=mode=='h'
 cap=mode in ('caption','figure')
 opts={'h':'<w:keepNext/><w:pageBreakBefore/>','caption':'<w:keepNext/>','figure':'<w:keepLines/>'}.get(mode,'')
 align='center' if cap else 'left' if header else 'both'
 ind='<w:ind w:firstLine="720"/>' if mode=='body' else ''
 emph='<w:b/>' if header else '<w:i/>' if cap else ''
 return f'<w:p><w:pPr>{opts}<w:spacing w:after="110" w:before="60" w:line="276" w:lineRule="auto"/>{ind}<w:jc w:val="{align}"/></w:pPr><w:r><w:rPr>{emph}<w:sz w:val="24"/></w:rPr><w:t>{escape(s)}</w:t></w:r></w:p>'
parts=[]
def p(s,mode='body'):parts.append(text(s,mode))
def section(s):p(s,'h')
def table(title,widths,rows):
 p(title,'caption')
 widths=[round(9220*w/sum(widths)) for w in widths]
 borders=''.join(f'<w:{a} w:val="single" w:sz="4" w:color="8E9FA4"/>' for a in ('top','left','bottom','right','insideH','insideV'))
 parts.append(f'<w:tbl><w:tblPr><w:tblW w:w="{sum(widths)}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>{borders}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+''.join(f'<w:gridCol w:w="{w}"/>' for w in widths)+'</w:tblGrid>')
 for i,row in enumerate(rows):
  assert len(row)==len(widths)
  header='<w:tblHeader/>' if not i else ''
  parts.append(f'<w:tr><w:trPr><w:cantSplit/>{header}</w:trPr>')
  for j,(s,w) in enumerate(zip(row,widths)):
   shade='<w:shd w:val="clear" w:fill="D9F1F7"/>' if not i else ''
   align='left' if not j else 'center'
   parts.append(f'<w:tc><w:tcPr><w:tcW w:w="{w}" w:type="dxa"/>{shade}<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="55" w:after="55"/><w:jc w:val="{align}"/></w:pPr><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>{escape(str(s))}</w:t></w:r></w:p></w:tc>')
  parts.append('</w:tr>')
 parts.append('</w:tbl>')
images={}
def figure(name,title):
 data=Path('visualize_results/figures/phase5_'+name+'.png').read_bytes()
 w,h=struct.unpack('>II',data[16:24])
 cx=5750000;cy=round(cx*h/w)
 idx=501+len(images)
 images[idx]=data
 parts.append(f'''<w:p><w:pPr><w:keepNext/><w:spacing w:before="100" w:after="30"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing>
 <wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
 <wp:extent cx="{cx}" cy="{cy}"/><wp:docPr id="{idx}" name="phase5_{name}" descr="{escape(title)}"/>
 <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
 <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="{idx}" name="{name}.png"/><pic:cNvPicPr/></pic:nvPicPr>
 <pic:blipFill><a:blip r:embed="rId{idx}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
 <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>
 </a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>''')
 p(title,'figure')

section('B3.9. Dữ liệu mở rộng và nguyên tắc kiểm tra độc lập')
p('Kết quả chính thức trên 1.000 mẫu vẫn là 18.177 bộ với BKR và 14.952 bộ với phương pháp hình chữ nhật bao. Tỷ lệ sử dụng vải trung vị của BKR là 78,6%. Cả 1.000 sơ đồ đều hợp lệ. Nhóm giữ nguyên cấu hình này và chỉ đánh giá bộ điều phối mới trên tập con.')
p('Để kiểm tra khả năng xử lý các dạng hình khác với rập quần, nhóm bổ sung 36 mẫu. Mỗi họ mới chỉ thuộc một tập. Hai nguồn nghiên cứu bên ngoài được dành riêng cho lần kiểm tra cuối. Nhóm kiểm tra cấu trúc trước khi chạy và dùng phương án A trong lần đo cuối để xác nhận sáu mẫu này giải được.')
table('Bảng 11. Phân chia dữ liệu ngoài phân phối (OOD).',[2.4,1.1,6.5],[
 ['Mục đích','Số mẫu','Đặc trưng và nguồn'],
 ['Huấn luyện','25','Năm mẫu mỗi họ. Hình tròn, đa giác lõm nhiều đỉnh, đa giác lồi, kích thước chênh lệch lớn và bộ 30 loại.'],
 ['Kiểm định','5 + 24','Năm bộ chữ L và T mới cùng 24 mẫu đã dùng trong E6 và E7.'],
 ['Kiểm tra','6','Terashima 1, Terashima 2, Gardeyn, Albano, Dagli [15] và Shirts [16].']])
p('Các mẫu tự sinh dùng hạt giống 57193. Cả 30 mẫu đều qua bộ giải mặc định ở 10 giây và bộ kiểm tra độc lập. Các bộ có tối đa 30 loại và 40 chi tiết. Đa giác có từ 3 đến 256 đỉnh. Nhóm giữ khổ vải 6.000 × 1.500 mm, cho phép xoay tự do và cấm lật. Sơ đồ phải đủ bộ và có khoảng cách nhỏ nhất ít nhất 1,0001 mm.')
p('Nhóm dùng dữ liệu từ ESICUP theo giấy phép CC0-1.0 và Shirts từ OR-Datasets theo giấy phép MIT. Đây là dữ liệu nghiên cứu, chưa xác nhận quy định cuộc thi. Nhóm giảm số chi tiết của Gardeyn từ 50 xuống 20 và Shirts từ 99 xuống 34, giữ đủ các loại. Mỗi mẫu được tịnh tiến và co giãn đồng đều để diện tích một bộ bằng 650.000 mm². Điều kiện xoay và số lượng đã thay đổi nên không thể so trực tiếp với kết quả công bố của các bộ dữ liệu này.')
p('Tệp data/ood_ext/manifest.json ghi địa chỉ nguồn, giấy phép, số lượng gốc và mới, hệ số tỷ lệ, họ hình dạng và tập sử dụng. Các hệ số theo thứ tự ở Bảng 11 là '+', '.join(fmt(x['scale'],6) for x in json.loads(Path('data/ood_ext/external.json').read_text()))+'. Giá trị đầy đủ nằm trong tệp kê khai.')
p('Khi xử lý hình tròn, bộ giải và bộ kiểm tra cùng dùng đa giác ngoại tiếp 64 cạnh. Vì vậy, diện tích dùng trong phép tính WA của nhóm này là diện tích đa giác ngoại tiếp. Cách biểu diễn đó giữ khoảng cách an toàn và làm diện tích tính điểm lớn hơn một chút so với hình tròn lý tưởng.')
section('B3.10. Lựa chọn cấu hình và thời điểm đạt nghiệm')
p('Ở thời hạn 60 giây, nhóm dùng lại 352 lượt của 88 mẫu gốc và chạy thêm 264 lượt trên 25 mẫu huấn luyện mới, 12 mẫu kiểm định gốc và 29 mẫu kiểm định OOD. Mỗi mẫu được thử với bốn cấu hình. Nhóm ưu tiên diện tích thừa WA thấp hơn, sau đó chọn thời điểm đạt nghiệm sớm hơn khi WA bằng nhau.')
p('Nhật ký mới lưu số bộ, WA, tỷ lệ sử dụng vải, giai đoạn, thời gian và khoảng cách nhỏ nhất sau khi kiểm tra từng lần cải thiện. Nhóm thu được 530 mốc ở 60 giây và 324 mốc ở 120 giây. Với mỗi mốc, nhóm lấy nghiệm hợp lệ cuối cùng đã tìm được. Dữ liệu cũ chỉ còn kết quả cuối và thời gian tới nghiệm đó nên nhóm để trống các mốc thiếu.')
p('Trong 40 mẫu chạy thêm ở 120 giây (22 mẫu gốc và 10 mẫu OOD thuộc tập học, cùng 8 mẫu kiểm định), chỉ 28 mẫu giữ nguyên cấu hình đứng đầu. Có 5 mẫu đổi thứ tự do thời gian khi bằng điểm và 7 mẫu tăng WA nếu giữ lựa chọn ở 60 giây. Tổng phần tăng là 3.278.744,55 mm². Vì vậy, kết quả sàng lọc chưa đủ để dự đoán thứ hạng khi thi.')
p('Khi đối chiếu diện tích từ tọa độ, nhóm phát hiện một dòng K4 của disks3.json có số bộ và WA không khớp. Nhóm loại dòng này và đo lại đúng lượt huấn luyện đó. Bảng 12 và so sánh T2 dưới đây dùng dữ liệu sau kiểm tra. Mục B3.15 phân biệt mô hình huấn luyện lại với mô hình đã khóa trước lần kiểm tra OOD.')
total=read('train_t1_checked')['total']
table('Bảng 12. Đánh giá chéo T1 trên 113 mẫu ở 60 giây. Mỗi lượt giữ lại một họ.',[4.3,1.4,2.1,2.2],
 [['Phương pháp','Tổng bộ','ΣWA (m²)','Σ thời gian tới nghiệm (s)']]+[[name,fmt(total[k]['n']),m2(total[k]['WA']),fmt(total[k]['timeToBest'],2)] for k,name in [('constant','Cấu hình cố định tốt nhất trên phần học'),('knn','7 láng giềng gần nhất'),('forest','Rừng ngẫu nhiên'),('oracle','Biết trước kết quả từng mẫu')]])
p('Nhóm tính tám đặc trưng tĩnh và gom 88 mẫu rập gốc thành một họ, cùng năm họ tự sinh. Rừng 40 cây dự đoán WA và thời gian của từng cấu hình. Trong 13 bộ chênh lệch so với cách chọn cố định, 10 bộ đến từ họ có kích thước chênh lệch lớn và 3 bộ từ họ rập gốc. Hàng cuối là giới hạn tham khảo của danh mục.')
p('Ở T2, nhóm cập nhật thông tin ban đầu của LinUCB từ 991 lượt chọn thao tác tinh chỉnh. Việc chia thời gian tạo khối vẫn học trực tuyến. Trên 41 mẫu kiểm định ghép cặp, khi giữ nguyên T1 chung, hai phương án cùng đạt 556 bộ. Tổng WA thay đổi từ 109,344 xuống 109,021 m² và tổng thời gian tới nghiệm từ 1.845,29 xuống 1.844,92 giây. Với một lần khởi tạo, chưa phân biệt được tác động ổn định.')
section('B3.11. Điều kiện dừng và cơ chế dự phòng')
p('Nhóm tiếp tục tắt T3. Ở bản tinh chỉnh mới, mỗi lần LinUCB chuẩn bị chọn thao tác là một điểm quan sát. Nhãn dương cho biết sau điểm đó số bộ còn tăng. Nhóm dùng năm thành phần ngữ cảnh của thao tác, tỷ lệ thời gian đã dùng và tỷ lệ số bộ so với cận trên để huấn luyện lại mô hình cây tăng cường.')
p('Tập học có 11 nhãn dương trong 734 điểm. Trên 12 mẫu giữ riêng, cả 257 điểm của 60 lượt đều mang nhãn âm. Với ngưỡng xác suất 0,05, mô phỏng dừng cả 60 lượt mà không mất bộ. Vì tập giữ riêng thiếu tình huống còn có thể tăng số bộ, kết quả này chưa chứng minh được tỷ lệ dừng nhầm không quá 1%. Cách lấy điểm mới khác thí nghiệm có 2 nhãn dương trên 95 điểm trước đây.')
p('Các kết quả từ đây đến hết mục B3.14 dùng cấu hình C đã khóa trước khi mở tập kiểm tra. C có hai điều kiện dự phòng khi chọn cấu hình. Trước hết, nhóm lấy khoảng cách Euclid trung bình tới bảy láng giềng sau khi chuẩn hóa tám đặc trưng theo độ lệch chuẩn của tập học. Nếu khoảng cách vượt 2,8991, nhóm dùng T1 chung. Nếu dự báo giảm WA dưới 1% diện tích tấm so với T1 chung, nhóm cũng trở về cấu hình này.')
p('Nhóm lần lượt thử các phân vị 90, 95 và 99 của khoảng cách khi loại chính mẫu đang xét, kết hợp với bốn ngưỡng lợi ích từ 0,1% đến 1%. Phân vị 99 và ngưỡng 1% cho tổng WA thấp nhất trong 12 phương án trên 41 mẫu kiểm định. Bảng 13 cho thấy ảnh hưởng trái chiều giữa hai nhóm.')
val=read('guard_validation')['report']
table('Bảng 13. Phát lại lựa chọn T1 trên nhật ký 60 giây, trước khi đổi quy tắc chia thời gian.',[3.4,2,2.3,2.3],
 [['Tập kiểm định','Đổi cấu hình','WA khi tắt (m²)','WA khi bật (m²)']]+[[label,f"{v['changed']}/{v['on']['files']}",m2(v['off']['WA']),m2(v['on']['WA'])] for label,v in [('Rập gốc',val['val']),('OOD',val['validation'])]])
p('Trong lượt giải 120 giây, ở lần chia thời gian đầu tiên từ giây 30, nhóm so mật độ khối cao nhất với trung bình của bảy mẫu gần nhất đã chạy T1 chung. Dữ liệu tham chiếu gồm 32 mẫu học ở 120 giây. Nếu thấp hơn quá 5 điểm phần trăm, nhóm tính tỷ số tₖ/√k cho mỗi khối k bộ, trong đó tₖ là thời gian đã dùng cho khối. Nhóm cấp lượt tiếp theo cho khối có tỷ số nhỏ nhất. Thư viện khối và nghiệm đang giữ được bảo toàn. Thay đổi này chỉ áp dụng khi chia thời gian tạo khối, còn LinUCB vẫn chọn thao tác tinh chỉnh.')
section('B3.12. So sánh ghép cặp ở thời hạn 120 giây')
p('Nhóm lấy đều 200 mẫu có chỉ số chia 5 dư 4, không trùng 88 mẫu học T1. Phương án A dùng BKR mặc định theo quy tắc, B dùng bộ tham số chính thức và C dùng rừng ngẫu nhiên, T2 cập nhật cùng cơ chế dự phòng. Mỗi mẫu chạy trên một luồng, tối đa 11 lượt song song. Nhóm đổi thứ tự các phương án theo mẫu và dùng cùng giá trị khởi tạo khi so sánh.')
main=summary['main1']
table('Bảng 14. Kết quả trên 200 mẫu gốc với cùng giá trị khởi tạo 1.',[4,2,2,2],
 [['Chỉ số','A','B','C']]+[[s]+[fmt(main[k][col]*mult,n) for k in 'ABC'] for s,col,mult,n in [
 ('Tổng số bộ','n',1,0),('Tổng WA (m²)','WA',1e-6,3),('Sử dụng trung vị (%)','util',100,3),('Phân vị 10 (%)','p10',100,3),('Thời gian chạy (s)','runtime',1,3),('Tới nghiệm cuối (s)','timeToBest',1,3),('Tới 95% số bộ cuối (s)','t95',1,3),('Chọn cấu hình (ms)','inferenceMs',1,3),('Điều phối LinUCB (ms)','controllerMs',1,3),('Sơ đồ hợp lệ','valid',1,0)]])
p('Các thời gian ở Bảng 14 là trung vị. Thời gian chạy gồm giải và tuần tự hóa nghiệm, không gồm đọc tệp và kiểm tra lại. Chi phí suy luận B được ước lượng bằng lần gọi riêng. Với C, phép đo đầu tiên trên từng luồng còn gồm đọc mô hình. Thời gian điều phối chỉ gồm chọn và cập nhật LinUCB.')
figure('sets','Hình 17. Tổng số bộ với giá trị khởi tạo 1. Mỗi nhóm dùng một thang đo riêng.')
p('Ở các mốc 20, 30, 60, 90 và 120 giây, C đạt lần lượt 3.024, 3.024, 3.024, 3.559 và 3.680 bộ. Việc cải thiện khối riêng lẻ chưa tạo ra sơ đồ toàn tấm mới trước khi ghép khối. Trung vị đạt 95% số bộ cuối là 88,937 giây. Chương trình vẫn chạy khoảng 110,4 giây do mốc dừng 0,92 × 120 giây.')
section('B3.13. Độ ổn định giữa hai lần khởi tạo')
p('Phương án C xếp thêm 7 bộ so với B trên 200 mẫu ở lần khởi tạo 1. Trong 151 mẫu bằng điểm, C chạy nhanh hơn ở 80 mẫu. Sai khác nhỏ về thời gian chịu ảnh hưởng của cách cắt giờ theo đồng hồ thực. Nhóm giữ riêng số lần bằng điểm trong Hình 18.')
figure('pairs','Hình 18. Số mẫu thắng, hòa và thua theo WA ở lần khởi tạo 1. Các số bên phải theo thứ tự trong chú giải.')
labels=['200 mẫu gốc','40 mẫu chung','40 mẫu chung','OOD kiểm định','OOD kiểm định','OOD kiểm tra','OOD kiểm tra']
table('Bảng 15. Tổng WA (m²) theo tập và giá trị khởi tạo. D dùng AI mới khi tắt dự phòng.',[3.1,1.1,1.7,1.7,1.7,1.7],
 [['Tập mẫu','Lần','A','B','C','D']]+[[s,k[-1]]+[m2(v[a]['WA']) for a in 'ABCD'] for s,(k,v) in zip(labels,summary.items())])
p('Trên 40 mẫu chung, C và B đều đạt 745 bộ ở lần 1 nhưng C thừa thêm 0,477 m². Diện tích một bộ khác nhau giữa các mẫu nên tổng số bộ bằng nhau chưa bảo đảm tổng WA bằng nhau. Ở lần 2, C đạt 742 bộ, B đạt 740 bộ và C giảm 0,898 m² vải thừa. Chênh lệch đổi dấu nên chưa phân biệt được hai phương án.')
p('Trên 29 mẫu kiểm định OOD, tổng số bộ A/B/C lần lượt là 349/352/349 và 352/356/356. Trên sáu mẫu kiểm tra mới, C và A cùng đạt 66 bộ ở cả hai lần, đạt ngưỡng cho phép giảm tối đa 0,5% so với A. B đạt 67 và 68 bộ. Chỉ sáu mẫu với cùng diện tích chuẩn hóa chưa đủ để suy rộng sang các đơn hàng mới.')
p('Chẳng hạn, trên set_000379.json, diện tích một bộ là 1,052 m². B và C đạt 7 và 6 bộ ở lần 1, rồi đổi thành 6 và 7 bộ ở lần 2. Chỉ riêng mẫu này đã làm chênh lệch WA giữa hai phương án dịch chuyển 2,104 m².')
section('B3.14. Tác động của dự phòng và giới hạn của phép đo')
figure('guard','Hình 19. Tỷ lệ mẫu thực sự đổi cấu hình hoặc đổi cách chia thời gian. Mỗi mẫu được tính một lần trong mỗi nhóm.')
p('Ở 200 mẫu gốc, 123 mẫu chuyển về T1 chung do lợi ích dự đoán thấp. Không mẫu nào phải đổi cách chia thời gian. Trên tập kiểm định OOD, 22 mẫu đổi cấu hình trước khi giải. Có 26 mẫu đổi cách chia thời gian ở lần 1 và 23 mẫu ở lần 2. Tính cả hai cơ chế, số mẫu bị tác động lần lượt là 28 và 27 trên 29.')
p('Trên sáu mẫu kiểm tra, năm mẫu vượt ngưỡng khoảng cách và một mẫu có lợi ích dự đoán thấp. T1 đã chọn cấu hình chung trên Terashima 1, nên chỉ năm mẫu thực sự đổi lựa chọn. C và D đều đạt 66 bộ ở cả hai lần. Trên tập kiểm định OOD, bật dự phòng làm tổng WA tăng 4,353 và 2,250 m² so với D. Nhóm chưa có bằng chứng cơ chế này bảo vệ được điểm số một cách ổn định.')
p('Tất cả 930 lượt A, B, C và 310 lượt đối chiếu D đều hợp lệ qua bộ kiểm tra độc lập. Thời gian chạy lớn nhất là 110,608 giây khi lấy tròn lên đến mili giây. C đạt mức sử dụng trung vị 78,785% trên 200 mẫu, còn thiếu 1,215 điểm phần trăm so với mốc 80%. Thời gian chạy trung vị vẫn cao hơn 90 giây khoảng 20,423 giây.')
p('Nhóm giữ B làm bản chính. C chưa được đo trên đủ 1.000 mẫu, kết quả giữa hai lần khởi tạo chưa nhất quán và số bộ trên tập kiểm tra mới thấp hơn B. Nhóm đề xuất bổ sung nhiều đơn hàng có diện tích khác nhau, thu thêm tình huống tinh chỉnh thành công để kiểm tra T3 và tách riêng tác động của hai cơ chế dự phòng trong lần đo sau.')
p('Các tệp collect_transfer.json, train_t1_checked.json, train_t3_checked.json, guard_validation.json và benchmark_summary.csv trong results/phase5_extension/ cho phép đối chiếu Bảng 12–15. Nhật ký benchmark_runs.json lưu các mốc nghiệm đã kiểm tra của từng lượt.')
section('B3.15. Kiểm tra lại dữ liệu huấn luyện và phạm vi kết luận')
p('Nhóm tính lại diện tích từ tọa độ 1.060 mẫu, rồi đối chiếu từng mốc với công thức WA = 9.000.000 − n × diện tích một bộ. Trong 264 lượt sàng lọc mới, một dòng ghi 11 bộ nhưng WA tương ứng với 10 bộ dù cờ hợp lệ được bật. Nhóm chưa xác định được nguyên nhân vì nhật ký ban đầu không lưu tọa độ của từng sơ đồ.')
p('Nhóm giữ riêng dòng lỗi trong collect_quarantine.json. Lần kiểm chứng K4 đạt 11 bộ, WA bằng 2.173.140,192 mm² và khe nhỏ nhất 1,013599 mm. Nhóm lưu tọa độ lần này, kiểm tra lại độc lập rồi tạo collect_60_checked.json. Từ đó, nhóm yêu cầu số bộ, tỷ lệ sử dụng và WA cùng khớp trước khi chấp nhận một nghiệm.')
p('Nhóm huấn luyện lại T1, T2, T3 trên phần học đã sửa, rồi dùng tập kiểm định cũ để chọn ngưỡng dự phòng. Mô hình sau kiểm tra được ký hiệu C′. Rừng ngẫu nhiên vẫn đứng đầu trong hai cách học T1. Trên 41 mẫu kiểm định, ngưỡng khoảng cách đổi từ phân vị 99 sang 90 (2,1844). Ngưỡng lợi ích vẫn là 1%. Trên nhật ký 60 giây, dự phòng đổi lựa chọn ở 9/12 mẫu gốc và 29/29 mẫu OOD. Tổng WA tăng từ 81,967 lên 82,996 m² trên nhóm OOD.')
checked=read('benchmark_checked_summary')
rows=[['Tập mẫu','Lần','Bộ C','Bộ C′','WA C (m²)','WA C′ (m²)','Đổi T1']]
for label,key in zip(labels[:5],list(summary)[:5]):
 before=summary[key]['C']
 after=checked[key+'C']
 rows.append([label,key[-1],fmt(before['n']),fmt(after['n']),m2(before['WA']),m2(after['WA']),str(after['differentChoice'])+'/'+str(before['files'])])
table('Bảng 16. Đối chiếu C và C′ trên cùng mẫu và giá trị khởi tạo ở 120 giây.',[2.55,.8,1,1,1.65,1.65,1.35],rows)
p('Cột cuối đếm số mẫu mà hai phiên bản chọn cấu hình khác nhau sau bước dự phòng ban đầu. Do cắt theo đồng hồ thực, một phần chênh lệch giữa hai lần chạy có thể do tải máy. Nhóm không dùng lần đo này để thay thế các số liệu trong Hình 17–19.')
p('Cả 356 lượt kiểm chứng đều hợp lệ. Trên 200 mẫu, C′ đạt tỷ lệ sử dụng trung vị 78,461%, thời gian đạt 95% số bộ cuối là 88,939 giây và thời gian chạy trung vị là 110,428 giây. So với B, tổng WA trên 40 mẫu chung vẫn đổi chiều giữa hai lần khởi tạo. Trên OOD kiểm định, tắt dự phòng cho 355 bộ ở cả hai lần, tương ứng 80,507 và 79,697 m² vải thừa.')
p('Nhóm chỉ kiểm chứng C′ trên các mẫu gốc và OOD kiểm định. Sáu mẫu OOD kiểm tra được giữ nguyên sau một đợt đo, nên chưa có kết quả kiểm tra độc lập cho C′. Muốn đánh giá lại cần dành riêng các họ hình mới. Kết quả chính thức vẫn là 18.177 bộ của B trên 1.000 mẫu.')
refs=text('[15] ESICUP. Cutting & Packing Datasets. Terashima 1, Terashima 2, Gardeyn, Albano và Dagli. github.com/ESICUP/datasets/tree/main/2d_irregular.','ref')+text('[16] Oliveira, Ó. A. M. de. OR-Datasets. Shirts, bộ dữ liệu xếp hình hai chiều. github.com/Oscar-Oliveira/OR-Datasets.','ref')
src=Path('Ho_so_IT_Hackathon_2026_final.docx')
out=Path(sys.argv[1] if len(sys.argv)>1 else 'Ho_so_IT_Hackathon_2026_ext.docx')
def insert(doc,needle,content):
 i=doc.rindex('<w:p ',0,doc.index(needle))
 return doc[:i]+content+doc[i:]
with ZipFile(src) as z,ZipFile(out,'x',ZIP_DEFLATED) as dest:
 for name in z.namelist():
  data=z.read(name)
  if name=='word/document.xml':
   xml=data.decode()
   for i in (11,12,13):
    assert xml.count('Bảng '+str(i))==1
    xml=xml.replace('Bảng '+str(i),'Bảng '+str(i+6))
   xml=insert(xml,'B6. Sản phẩm của đề tài',refs)
   xml=insert(xml,'. Kế hoạch và phương pháp nghiên cứu',''.join(parts))
   data=xml.encode()
  if name=='word/_rels/document.xml.rels':
   rel=''.join(f'<Relationship Id="rId{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/phase5_{i}.png"/>' for i in images)
   data=data.replace(b'</Relationships>',rel.encode()+b'</Relationships>')
  dest.writestr(name,data)
 for i,data in images.items():dest.writestr(f'word/media/phase5_{i}.png',data)
