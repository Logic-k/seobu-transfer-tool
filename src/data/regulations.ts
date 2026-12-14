import { BonusCategoryKey, GradeLevel, RegulationArticle, TeacherRole } from '../types/transfer';

export const REGULATION_ARTICLES: RegulationArticle[] = [
  {
    id: 'detail-art1-5',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제1~5조 (p.1)',
    chapter: '제1장 총칙 · 제2장 신규임용·초빙교사',
    articleNo: '제1조~제5조',
    title: '목적, 적용범위, 신규임용·기간제·초빙교사 원칙',
    roles: ['공통'],
    summary: '관내·관내전입·신규 배정 유·초등교원(특수학교 유·초등부 및 각급학교 영양교사 포함)에 적용.',
    content:
      '제1조~제2조에 따라 관내 유·초등교원(특수학교 유·초등부, 각급학교 영양교사 포함)에 적용한다. 신규임용 교사는 공개전형 성적순으로 거주지를 고려하여 배치하며(학기 도중은 결원교 배치), 기간제교사는 임용후보자 명부 등재자 중 희망자를 우선하여 학교장이 임용한다. 초빙교사는 시교육청 초빙교사 임용 지침에 따른다.',
    keyRules: [
      '제1조·제2조: 특수학교 유·초등부 교원 및 각급학교 영양교사 포함 적용',
      '제3조: 신규임용은 공개전형 성적순·거주지 고려, 학기 도중 임용은 결원교 배치',
      '제5조: 초빙교사는 시교육청 초빙교사 임용에 관한 지침 적용',
    ],
  },
  {
    id: 'detail-art6-7',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제6~7조 (p.1~2)',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제6조~제7조',
    title: '전보방침, 인사 급지 및 급지 조정 적용 원칙',
    roles: ['초등', '특수', '공통'],
    summary: '급지 상향 시 기존 전입자는 종전 급지, 하향 시 당해연도 전보자부터 조정 급지 적용(하향은 1년 예고).',
    content:
      '① 순환근무 원칙, 신상필벌 우대, 희망지 고려, 학교 통·폐합/신설/학급감축 등 불가피 시 근무기간 불문 전보 가능. 제7조: ① 인사 급지는 가·나·다·라 급지로 구분(<별표3>). ② 급지 상향 조정된 경우 조정 이전 전입자는 전입 당시 급지 적용, 하향 조정된 경우 당해연도 전보자부터 조정 급지 적용(단, 폐교 연계 신설교 전보특례 시 이전 학교 급지 적용 가능). ③ 상향은 당해연도부터, 하향은 1년 예고기간 후 적용한다.',
    keyRules: [
      '2027 상향(당해연도 적용): 부민(나→가), 온샘(나→가), 부암(다→나), 구포(다→나) → 기존 전입자는 종전 급지',
      '2027 하향(1년 예고 후 적용): 덕양(가→나), 성남(나→다) → 2027.3.1. 전보자부터 조정 급지',
      '2028 하향예고: 옥천·오륙도·연천(가→나), 대남·남산·청룡·토현(나→다), 감천·신촌(다→라)',
    ],
  },
  {
    id: 'detail-art8',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제8조 (p.2~3)',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제8조',
    title: '전보 대상, 50% 제한, 육아휴직·전임교 경력 합산, 다행복·IB학교',
    roles: ['초등', '특수'],
    summary: '가·나 급지 4년, 다·라 급지 3년 이상. 당해 학교 전 교사 50% 초과 금지(특수교사는 초과 가능).',
    content:
      '① 가·나 급지 4년, 다·라 급지 3년 이상. 3월 중 발령은 3.1.자 발령 간주. 휴직·파견·직위해제는 제외하되 육아휴직은 6개월까지 희망 시 합산(2022.3.1. 이후 기간). 시교육청 관내 파견 및 6개월 이내 파견은 합산. 농어촌학교(가·나) 3년 이상 비정기 전보 가능(근무기간 준용 급지점). ② 당해 학교 전 교사 50% 초과 금지(전출희망자 많으면 장기근무자·교육경력·생년월일 순, 유보희망자 많으면 단기근무자·교육경력·생년월일 순). ③ 과원·타교 복직/복귀자는 최초 정기전보 도래 시 1회 전임교 경력 합산 가능(교육력 제고 학교 간 전보는 의무 합산). ⑤ 농어촌↔농어촌 3회(25.3.1.자부터), 농어촌↔교육력제고·교육력제고↔교육력제고 2회 허용. ⑥·⑨ 다행복·IB인증학교 지정 첫해 1년 이상 근무자 3명 이내 비정기 관내전출 가능.',
    keyRules: [
      '육아휴직 합산: 2022.3.1. 이후 육아휴직 6개월까지 본인 희망 시 합산',
      '신설교 최초 정기전보 시 50% 초과 예상 범위 내 희망전보 가능(가·나 3년↑ / 다·라 2년↑)',
      '제8조제3항 합산 시 전임교·현임교 중 낮은 급지점 적용 (요령 p.33)',
    ],
  },
  {
    id: 'detail-art9-rank',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제9조 ①~②1) (p.3), 요령 p.5·32',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제9조 제1항~제2항1호',
    title: '전보 사정 원칙, 급지점 및 근무평정 순위점',
    roles: ['초등', '특수', '공통'],
    summary: '2027.3.1. 전보는 2024·2025 근평 평균 적용(동점 시 생년월일 빠른 자 → 전임교 급지점 → 가산점 → 근평순위점 순).',
    content:
      '① 전보 사정 점수 순위로 전보하며 동점 시 생년월일 빠른 자 → 전임교 급지점 상위자 → 가산점 상위자 → 근무평정 순위점 상위자 순. ② 기본점: 1) 급지점은 가(2/4/6/8), 나(4/8/12/16), 다(7/14/21), 라(8/16/24). 2) 근무평정 순위점은 최근 2년간(2024년 25.2.28.자 총괄표 + 2025년 26.2.28.자 총괄표) 평균을 산출하고 <별표9>에 따른다. 현임교 2년 미만은 피평정기간만 적용, 근평이 전혀 없으면 최하점 85점 적용, 동점 시 순위는 학교장이 정한다.',
    keyRules: [
      '초등·특수·유치원: <별표9> 순위/총인원 배점표 적용(23.7~20.7점)',
      '보건·사서: 수(3), 우(2), 미 이하(1) [세부기준 제40조·제53조] / 영양·상담: 수(3), 우(2), 미(1), 양(0) [서식 8-4]',
      '근평 평균 소수점 셋째자리까지 기재(넷째자리 반올림), 요령 p.32·39 참고',
    ],
  },
  {
    id: 'detail-art9-bonus',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제9조 ②2) (p.4~6), 기준 제18조 (p.3~4)',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제9조 제2항2호 1)~22)',
    title: '초등교사 가산점 22종 및 2027 신설·일몰 사항',
    roles: ['초등', '수석'],
    summary: '만 6개월↑=1년 간주. 전보우대 8종 중복 금지, 방과후 담당교사 27.2.28. 일몰, 통학차량·통합학교 신설.',
    content:
      '1) 표창(최상위 1종: 국무총리↑ 2 / 장관·교육감·교육장 1), 2) 소년체전(전국 3/2/1.5, 시도 1.5/1/0.5), 4) 교과전담(22.3~24.2 월0.1 상한2 / 22.2이전 상한3), 5) 전보우대(중복 금지), 6) 보결수업·교과·담임 파견(월0.1 상한3), 7) 다급지 50% 초과 유예(10.2.28. 이전 연0.5), 8) 방과후·돌봄 유공(연1 상한3, 방과후 담당은 27.2.28. 이전 취득분만 인정), 10) 서부 영도구 근무(연0.5, 유예가산점 중복불가, 관내만), 11) 교육복지(교당1명 연1 상한3, 8호 중복금지), 12) 연구학교(승진 미부여 연1 상한3), 14) 6학년 담임(월0.1 상한3), 15) 교육활동우수(19.3.1. 이전 연1 상한3, 4·14호 중복금지), 16) 보직교사(18.3.1. 이후 월0.1 상한3), 17) 학폭담당(36학급 미만 1명/이상 2명 월0.1 상한3), 18) 신설교 개교위원(1), 19) 적극행정(1), 20) 1학년 담임(25.3.1. 이후 월0.1, 14호+20호 합산 3점 상한), 21) [2027신설] 통학차량 담당(교당 1명 월0.1 상한3, 27.3.1. 이후, 16호 중복금지), 22) [2027신설] 통합학교 담당(최초 1년 교당 2명 이내 연1, 27.3.1.자부터).',
    keyRules: [
      '[2027 개정] 8) 방과후학교 업무 담당 교사: 2027.2.28. 이전 취득 가산점만 인정 (p.5)',
      '[2027 신설] 21) 통학차량 업무 담당 교사: 2027.3.1. 이후, 교당 1명, 월 0.1(상한 3), 보직(16호) 중복 금지 (p.6)',
      '[2027 신설] 22) 통합학교 업무 담당 교사: 통·폐합 최초 1년, 교당 2명 이내, 연 1점, 2027.3.1.자부터 (p.6)',
      '1·6학년 담임과 보직/학폭 중복 시 연 2점 상한 → NEIS 환산점 직접 수정(예: 각 1.000점) (요령 p.45)',
    ],
    is2027Amended: true,
    amendmentNote: '2027.3.1.자 통학차량(21호)·통합학교(22호) 신설 및 방과후 담당 일몰(27.2.28.한)',
  },
  {
    id: 'detail-art10',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제10조 (p.6), 요령 p.17~18',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제10조',
    title: '전보유예 사유 및 학교 보관 서류',
    roles: ['초등', '특수', '공통'],
    summary: '중증장애자녀 동일교, 정년 1년6월 이내, 교내 어린이집·유치원 위탁(2년+셋째1년), 운동부, 원도심·서부산권 학교운영.',
    content:
      '본인 희망에 따라 학교장 제청으로 유예 가능: 1. 중증 장애 자녀와 동일교 재직(자녀 재학기간), 3. 1년 6월 이내 정년, 4. 교내 어린이집 또는 공립유치원에 자녀 위탁 보육·교육(2026.12.31. 확정 포함) 2년 범위 내(셋째 자녀 +1년 연장), 5. 학교 운동부 지도교사(교육청 승인 교기, 1년간), 6. 원도심(동·서·영도·중구) 및 서부산권(강서·북·사상·사하구) 내 학교 운영 필요 교사(교당 1명, 1년간).',
    keyRules: [
      '전보유예원(서식 3-1) 및 증빙서류(장애증명서/재원증명서/인사자문위 회의록)는 학교 자체 보관',
      '제출: 공문(서식 3)은 교육행정데이터통합관리 제출(요령 p.2, 17)',
    ],
  },
  {
    id: 'detail-art12',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제12조 (p.7), 요령 p.4·19~22',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제12조',
    title: '전보특례 종류, 희망교 제한 및 사전협의 기준',
    roles: ['초등', '특수', '수석'],
    summary: '①영어(가→가 금지)·⑤발명·⑧운동부·②신설교·⑧3자녀는 1희망, ③통폐합·④학급감축·⑤가족분리·⑦중증장애는 5희망.',
    content:
      '교원인사자문위원회 자문을 거쳐 학교장 요청으로 관내 전보특례 가능: ①1호 영어교과전담(가→가 금지, 23.3.1.부터), 5호 발명교실, 8호 학교운동부 지도교사(교육청 승인 교기), ②신설 예정교 개교업무 추진위원(비정기 위촉 시 사전협의), ③학교 통·폐합·휴·폐교(사전협의), ④학교 분리·학급감축 과원(동급지 이하, 라→다 이하), ⑤동일교 부부·직계존비속·형제자매 분리전보(동급지 이하, 라→다 이하, 가산점 부여교 불가), ⑦중증장애자녀 부양 교사 임지 지정, ⑧3자녀 이상 부양 교사(초등: 2009.1.1. 이후 출생 1명 포함 3자녀 이상, 사전협의).',
    keyRules: [
      '1희망(구역 미기재, 사전협의 필수): ①영어·발명·운동부, ②신설교 개교위원, ⑧3자녀 이상',
      '5희망(구역 미기재): ③통폐합·휴폐교, ④분리·학급감축, ⑤가족분리, ⑦중증장애자녀',
      '회의록 첨부파일 규칙: (OO초 전보특례 회의록.pdf) (요령 p.20)',
    ],
  },
  {
    id: 'detail-art13-14',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제13~14조 (p.8), 요령 p.15~16',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제13조~제14조',
    title: '교육지원청 간 전보(청간전보) 제한, 명부 순위 및 전입 배치',
    roles: ['공통', '초등', '특수', '유치원', '보건', '영양', '사서', '수석'],
    summary: '2018.3.1. 이후 신규임용자와 비정기 청간전보자는 최초 정기전보 전 청간전보 불가. 명부 4단계 순위 적용.',
    content:
      '제13조: ① 비정기 청간전보자와 2018.3.1. 이후 신규임용 교사는 최초의 정기전보 시기 이전에 청간전보를 희망할 수 없다. ③ 청간전보 명부 순위: 1. 3자녀 이상 부양자 또는 중증 장애 자녀 부양자, 2. 희망하는 교육지원청 관내 계속 장기 거주자(초본 노란 형광펜 확인), 3. 관내 장기근속자(특수·국립·휴직·파견·직위해제 제외, 사립특채는 특채시점부터 단 동일청 공립초 포함), 4. 생년월일이 빠른 자. ⑤ 공동전보 학교는 별도 지침에 따름. 제14조: 국립·사립학교는 가급지, 특수학교는 라급지 적용.',
    keyRules: [
      '3자녀 기준: 초등·수석(2009.1.1. 이후 출생 1명↑ 포함) / 유치원·특수·보건·영양·사서(2018.1.1. 이후 또는 초2 이하 1명↑ 포함)',
      '재청간전보 시 직전 청간전보 시점부터 거주기간 산정(2015.3.1. 이후 적용) (서식 2-1 p.16)',
      '징계위원회 회부 중인 교사는 징계절차 종료 전까지 청간전보 불가 (서식 2-1 p.15)',
    ],
  },
  {
    id: 'detail-kinder',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제15~21조 (p.8~10), 기준 제34조 (p.3)',
    chapter: '제3장 제2절 유치원 교사 전보',
    articleNo: '제15조~제21조',
    title: '유치원 교사 전보(급지점·단설·통합학급·공동전보유치원)',
    roles: ['유치원'],
    summary: 'NEIS 미입력(한글 서식 8-6 작성), 희망유치원 15개(구역 미기재), 단설 연 1.5점(25.3.~), 공동전보유치원 근거 신설.',
    content:
      '급지는 <별표4>. 급지점은 가(0.3/0.5/0.8/1), 나(0.8/1.5/2.3/3), 다(1.7/3.3/5), 라(2.3/4.7/7). 가산점: 1) 단설유치원(25.3.1. 이후 연 1.5점 / 이전 1점), 3) 시교육청 파견(월 0.1점, 1호 중복금지), 4) 통합학급(특수학급 있는 원 월 0.03 상한 1 / 없는 원 월 0.05 상한 1.2), 5) 신설유치원(신설 첫해 전입자만 월 0.1 상한 2), 6) 개원업무 추진위원(1점, 5호와 중복 적용), 7) 보직교사(월 0.1 상한 3; 22.3.1.~ 5·6호 중복금지, 1호와 중복 가능하나 연 2점 상한), 8) 단일학급(연 0.5), 9) 학급감축 전보대상자(2점). 제20조 특례: ①통폐합, ③개원추진위원, ④다행복학교, ⑥3자녀(2018.1.1. 이후 출생 또는 초2 이하 포함). 제21조② 공동전보유치원 신설.',
    keyRules: [
      '유치원·유특 희망 입력: 관내·청간 모두 15개원 기재, 희망구역 미기재 (요령 p.4, 31)',
      '개원업무 추진위원(6호)과 신설유치원 근무경력(5호)은 중복 적용 허용 (개정 26.8.11.)',
      '[2027 신설] 제21조② 공동전보 유치원 운영 지침 연계 근거 신설',
    ],
    is2027Amended: true,
    amendmentNote: '개원업무 추진위원 가산점 5호 중복적용 명문화(제18조①2)6)), 공동전보유치원 신설(제21조②)',
  },
  {
    id: 'detail-special-elem',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제22~29조 (p.11~14)',
    chapter: '제3장 제3절 초등 특수교사 전보',
    articleNo: '제22조~제29조',
    title: '초등 특수교사 전보(50% 초과 허용·교류·과밀학급·순회 24점)',
    roles: ['특수'],
    summary: '특수학교·지원센터 라급지(순회 2년↑ 24점), 50% 초과 허용, 과밀학급 담임 월 0.1점(상한 3), 통합학교 담당 신설.',
    content:
      '특수학교와 특수교육지원센터는 라급지(순회교사 2년 이상 시 24점). 현임교 2년 이상 시 비정기 교류 신청 가능. 제24조 3호: 당해 학교 특수학급 담당 교사의 50% 초과 가능. 가산점(제25조): 1) 표창(2/1), 2) 특수학교·학급(연1) 및 순회(월0.1) 상한 3, 3) 교과전담(특수학교), 4) 전보우대 8종, 5~8) 방과후(27.2.28.한)·영도구(관내 연0.5)·교육복지·연구학교, 9) 특수학교 6학년 담임, 10) 교육활동우수, 11) 보직, 12) 학폭, 13) 개교추진위원, 14) 적극행정, 15) 과밀학급 담임(월0.1 상한3, 26.3.1.부터, 순회학생 제외·한시기간제 학급 불가), 16) 1학년 담임(9+16 합산 상한3), 17) [2027신설] 통합학교 업무 담당(제9조 22호 준용).',
    keyRules: [
      '제24조 3호: 특수학급 담당교사는 50%를 초과하여 전보대상자 선정 가능(유특도 2027 신설로 동일 적용)',
      '정기전보대상자는 특수교육지원센터 빈자리 있을 시 10희망 내 반드시 기재(특수학교는 7희망, 요령 p.52)',
      '제25조 17) 통합학교 업무 담당 교사 가산점 신설(26.8.11.) 및 방과후 27.2.28. 일몰',
    ],
    is2027Amended: true,
    amendmentNote: '초등 특수교사 통합학교 담당 가산점 신설(제25조②2)17)) 및 방과후 일몰',
  },
  {
    id: 'detail-special-kinder',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제30~36조 (p.14~16)',
    chapter: '제3장 제4절 유치원 특수교사 전보',
    articleNo: '제30조~제36조',
    title: '유치원 특수교사 전보(50% 초과 신설·급지점·과밀학급 2점)',
    roles: ['유치원특수'],
    summary: '특수학교 다급지·지원센터 라급지(순회 2년↑ 15점). 2027 신설: 특수학급 담당교사 50% 초과 허용.',
    content:
      '제31조② 특수학교 다급지, 특수교육지원센터 라급지. 제32조 3호(신설 26.8.11.): 당해 유치원 특수학급 담당 교사의 50% 초과 가능. 제33조 급지점: 가(1/2/3/4), 나(2/4/6/8), 다(4/8/12), 라(5/10/15), 순회교사 2년 이상 15점. 가산점: 1) 표창(2/1), 2) 특수학교·학급(연1)·순회(월0.1) 상한3, 3) 전보우대 8종, 4) 서부 영도구 유치원(관내 연0.5), 5) 연구학교(연1 상한3), 6) 단설유치원(연1), 7) 시교육청 파견(월0.1, 6호 중복금지), 8) 신설유치원(월0.1 상한2), 9) 개원추진위원(1, 8호 중복적용), 10) 보직(월0.1 상한3, 8·9호 중복금지), 11) 적극행정(1), 12) 과밀학급 담임(월0.1 상한 2점, 26.3.1.부터), 13) 학급감축 전보대상자(2점).',
    keyRules: [
      '[2027 신설] 제32조 3호: 유치원 특수학급 담당 교사도 50% 초과 전보 허용 (p.14)',
      '초등특수 과밀학급은 상한 3점이나, 유치원특수 과밀학급은 상한 2점임에 주의 (p.16)',
      '제34조: 중증장애자녀 동일유치원 재직 시 자녀의 특수학급 담임인 경우 유예 제외',
    ],
    is2027Amended: true,
    amendmentNote: '유치원 특수학급 50% 초과 허용(제32조3호) 및 개원추진위원 8호 중복적용(제33조9호)',
  },
  {
    id: 'detail-health',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제37~43조 (p.16~18)',
    chapter: '제3장 제5절 보건교사 전보',
    articleNo: '제37조~제43조',
    title: '보건교사 전보(소요연한·급지점·가산점·우대 6종)',
    roles: ['보건'],
    summary: '가·나 4년, 다 3년, 라 2년. 급지점(5/10/18/25), 근평 수3/우2/미이하1, 32학급·800명↑ 연0.5, 고령자(만55세↑) 우대 1점.',
    content:
      '급지는 <별표5>(총 301교, 27.3.1.자 위 표 따름). 전보대상: 가·나 4년, 다 3년, 라 2년 이상. 급지점: 가(1.3/2.5/3.8/5), 나(2.5/5/7.5/10), 다(6/12/18), 라(12.5/25). 근평: 수(3), 우(2), 미 이하(1) [단, 요령 p.32 표는 양(85미만)=0점 병기]. 가산점: 1) 2개교 겸임(연1 상한3), 2) 표창(2/1), 3) 연구실적(전국 1·2등급 2/3등급 1, 시도 1, 박사2/석사1, 최상위 1종), 4) 보건관련 연구·선도·건강검사·흡연예방(연1) / 그 외 연구학교(23.3.1.~ 연0.5, 교대부설초 26.3.~ 연1, 상한3), 5) 32학급 이상 또는 800명 이상(25.3.1.부터 연0.5, 2인배치교 유예 제외), 6) 전보우대: 장애가족(1), 1자녀(0.5), 2자녀(1), 3자녀↑(1.5), 고령자(27.1.1. 기준 만55세↑, 1), 노부모(0.5), 7) 감염병관리체계(17.3~23.2만 연1), 8) 교육활동우수(19.3.1. 이전), 9) 보건(성)교육연구회(연1 상한2), 10) 적극행정(1), 11) 신설교(최초 1년 0.5).',
    keyRules: [
      '전보우대 6종(중복금지): 장애가족(1), 1자녀(0.5), 2자녀(1), 3자녀↑(1.5), 고령자 만55세↑(1), 노부모 봉양(0.5)',
      '다·라 급지 1년 유예 / 교내 어린이집·유치원 위탁 2년 유예(상호 중복불가) / 정년 1년6월 이내 유예',
      '제43조: 유치원·초등학교 간 전보는 전보사정점 기준으로 교육장이 시행',
    ],
  },
  {
    id: 'detail-nutrition',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제44~50조 (p.19~21)',
    chapter: '제3장 제6절 영양교사 전보',
    articleNo: '제44조~제50조',
    title: '영양교사 전보(1·2·3군 급지·표창 1/0.5·노부모 0.5·학교급간)',
    roles: ['영양'],
    summary: '가·나·다 3년, 라 2년. 급지점(10/13/16/19), 근평 수3/우2/미1/양0, 표창 1/0.5점, 전보우대 3종(노부모0.5·장애가족1·3자녀1).',
    content:
      '급지는 <별표6>(1군 310교, 2군 26교, 3군 44교 = 380교). 전보대상: 가·나·다 3년, 라 2년 이상(신설교·3군 2·3식 학교는 비정기 희망 전보 가능). 급지점: 가(3.3/6.7/10), 나(4.3/8.7/13), 다(5.3/10.7/16), 라(9.5/19). 근평: 수(3)/우(2)/미(1)/양(0). 가산점: 1) 표창(국무총리↑ 1점 / 장관·교육감·교육장 0.5점, 23.3.1. 이후), 2) 급식연구학교(연1), 신설(2, 23.3.1. 이후), 현대화(1, 3개월↑), 라급지유예(11.3.1. 전입 폐지, 2), 공동급식(연0.5), 2·3식(연2 / 2인배치교 연1), 직영전환(1), 유치원 포함 급식교(25.3.1.부터 연0.3), 3) 전보우대: 노부모 봉양(25.3.1. 이후 0.5 / 이전 1), 장애가족 부양(1), 3자녀 이상(1), 4) 시교육청 파견(월0.2), 5) 적극행정(1).',
    keyRules: [
      '영양교사 표창은 국무총리↑ 1점, 장관·교육감·교육장 0.5점 (초등 2/1점과 다름!)',
      '전보우대 3종만 인정: 노부모 봉양(0.5), 장애가족 부양(1), 3자녀 이상(1)',
      '희망지 기재: 기입가능학교 전부 희망순(1·2·3군 표기) + 구역 5개(서부 4개) 모두 입력, 청간 시에도 관내란 필수(요령 p.4, 29)',
    ],
  },
  {
    id: 'detail-librarian',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제51~55조 (p.21~23), 기준 제52조 (p.3·11)',
    chapter: '제3장 제7절 사서교사 전보',
    articleNo: '제51조~제55조',
    title: '사서교사 전보(급지점·표창 1/0.5·2027 연구학교 가산점 신설)',
    roles: ['사서'],
    summary: '가·나 4년, 다 3년, 라 2년. 급지점(4/8/12/15), 표창 1/0.5점, [2027 신설] 연구학교 가산점(독서 연0.5/그외 연0.3, 상한 1).',
    content:
      '급지는 <별표7>(총 294교, 27.3.1.자 위 표 따름). 전보대상: 가·나 4년, 다 3년, 라 2년. 급지점: 가(1/2/3/4), 나(2/4/6/8), 다(4/8/12), 라(7.5/15). 근평: 수(3)/우(2)/미 이하(1). 가산점: 1) 표창(국무총리↑ 1 / 장관·교육감·교육장 0.5, 26.3.1. 이후), 2) 40학급↑ 또는 1,000명↑(연0.5), 독서환경개선사업(1), 신설교(최초 1년 1), [2027 신설] 연구학교(독서교육 연0.5 / 그 외 연0.3, 상한 1점, 27.3.1. 이후 근무 교사부터), 3) 전보우대 4종: 장애가족(1), 3자녀↑(1), 고령자(27.1.1. 기준 만55세↑, 1), 노부모(0.5), 4) 적극행정(1).',
    keyRules: [
      '[2027 신설] 사서교사 연구학교 근무경력(27.3.1.부터): 독서교육 영역 연 0.5 / 그 외 연 0.3 (최대 1점)',
      '표창은 2026.3.1. 이후부터 적용하며 국무총리↑ 1점 / 장관·교육감·교육장 0.5점',
      '전보우대 4종(중복금지): 장애가족(1), 3자녀↑(1), 고령자 만55세↑(1), 노부모(0.5)',
    ],
    is2027Amended: true,
    amendmentNote: '사서교사 연구학교 근무경력 가산점 신설(독서교육 연0.5/그외 연0.3, 상한 1점, 27.3.1.부터)',
  },
  {
    id: 'detail-master',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제56~61조 (p.23), 기준 제60~65조 (p.13~14)',
    chapter: '제3장 제8절 수석교사 전보',
    articleNo: '제56조~제61조',
    title: '수석교사 전보(업적평가 순위점 · 별도 청간전보)',
    roles: ['수석'],
    summary: '가·나 4년, 다·라 3년. 급지점·가산점은 제9조 준용, 근평 순위점은 업적평가 순위점 적용(지원청 입력).',
    content:
      '수석교사 배치교는 별도 계획에 따르며 인사급지는 초등교사 급지(<별표3>)에 준한다. 전보사정점은 제9조에 준하고 근무평정순위점은 업적평가 순위점을 적용한다(요령 p.9: 서식 1-2 작성 시 근평 미기재, 지원청에서 업적평가 평균으로 <별표9> 입력). 정년 1년 6월 이내 유예 가능, 청간전보는 초등교사와 별도 시행.',
    keyRules: [
      '한글파일(서식 8-1)로 전보내신서 작성(NEIS 미입력) (요령 p.4, 26)',
      '업적평가 평균에 의한 순위점은 지원청에서 일괄 산정·입력',
    ],
  },
  {
    id: 'main-special-school',
    source: '인사관리기준',
    pdfRef: '기준 제55~59조 (p.11~13, 신구대비표 p.3)',
    chapter: '제4장 제6절 특수학교(특수교육지원센터) 교사 전보',
    articleNo: '기준 제55조~제59조',
    title: '특수학교·특수교육지원센터 전보 및 2027 방과후 일몰',
    roles: ['특수', '유치원특수'],
    summary: '특수학교 4년(솔빛·한솔 3년), 지원센터 2년. [2027 개정] 특수학교 방과후·돌봄 가산점 27.2.28.까지 적용.',
    content:
      '제56조① 특수학교 4년(부산솔빛·부산한솔 3년) 이상, 특수교육지원센터 2년 이상. ② 전교사 50% 초과 금지(단, 특수학교 유·초등과 유치원·초등 특수학급 교류 시 세부기준에 따라 예외). ⑤ 특수학교 2개교 이상 연속 근무한 유치원교사는 유치원 특수학급으로 교류. 제57조 가산점 (11) 특수학교 방과후·돌봄 담당 초등교사(교당 1명 월 0.1점, 상한 3) 및 초등학교 방과후 유공(연 1점)은 2024.3.1.~2027.2.28. 업무 담당교사까지만 적용하도록 2027 개정. 제59조: 순회교사 근무연한 2년.',
    keyRules: [
      '[2027 개정] 기준 제57조(11): 특수학교 방과후·돌봄 가산점 적용기간 2024.3.1.~2027.2.28.로 명문화(p.3)',
      '부산솔빛학교·부산한솔학교 전보대상 소요연한 3년, 그 외 특수학교 4년, 지원센터 2년',
    ],
    is2027Amended: true,
    amendmentNote: '특수학교 방과후·돌봄 가산점 일몰(2027.2.28.까지 적용)',
  },
  {
    id: 'detail-vp-principal',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제62~66조 (p.24), 기준 제66~69조 (p.4·14)',
    chapter: '제3장 제9절 교(원)장·교(원)감 전보',
    articleNo: '제62조~제66조',
    title: '교(원)장·교(원)감 전보(급지 <별표1·2>, 서식 7, 2027 개정)',
    roles: ['교감', '교장', '공통'],
    summary: '현임교 2~3년 근무자 대상(증치 예외). 2027 개정: 근무연한 예외 사유에 "학교 실정" 명료화 및 조항 분리.',
    content:
      '교(원)장 급지는 <별표1>, 교(원)감 급지는 <별표2>. 현임교 2년 이상 3년 근무자 대상(증치 교감 예외). 2027 개정으로 근무기간 제한 예외 사유에 "학교 실정"을 명시하고 "다"급지 1년 초과·정년/임기 잔여 2년 이내 예외 규정을 별도 항으로 분리. 서식 7 교(원)감 인적사항 및 희망조사서는 근평을 기입하지 않고 별도 제출(생활담당/교무담당 구분). 승진임용 교(원)감은 경합지 미배치(증치 제외), 청간전보는 현임교 1년 이상·관내 2년 이상.',
    keyRules: [
      '[2027 개정] 제66조(세부 제62조②): 예외사유 "학교 실정" 명료화, 다급지 정년잔여 2년 이내 예외 항 분리',
      '[교(원)장 급지] 2027.3.1. 하향: 감천(나→다) / 2028.3.1. 하향예고: 토현(가→나) (기준 p.4)',
      '서식 7: 근평란 기입 금지, 유·초등담당(팀장) 별도 제출 (요령 p.6, 23)',
    ],
    is2027Amended: true,
    amendmentNote: '교(원)장·감 예외사유 "학교 실정" 추가 및 조항 분리(기준 p.4), 감천(나→다) 하향',
  },
  {
    id: 'detail-special-punish',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제67조·67조의1 (p.24~25), 기준 제73조·73조의1 (p.15)',
    chapter: '제3장 제10절 특별전보 · 긴급전보',
    articleNo: '제67조 · 제67조의1',
    title: '특별전보 및 긴급전보(교권침해 피해 교원 등)',
    roles: ['공통'],
    summary: '근무기간 불문 인사위원회 심의로 특별전보(징계, 주의·경고 3회↑, 직위해제 복직 등). 희망교 미기재.',
    content:
      '제67조(특별전보): 현임교 근무기간 불문하고 교육지원청 인사위원회 심의로 특별전보 가능(1. 직무수행능력 부족/근평 저조-사전 직무연수 부과 필수, 2. 징계처분·불문경고 포함, 3. 채용제한 관련 주의·경고 1회, 4. 당해 학교 주의·경고 3회 이상, 5. 직위해제 후 복직, 6. 연간 3회 이상 경위서, 7. 품행문란 등, 8. 교육전문직원→교사 전직, 9. 기타 불가피). 제67조의1(긴급전보): 국민권익위원회 요구 시 학기 중 긴급전보 가능, 교권 침해 피해 교원 희망 시 희망 근무지 우선 긴급전보 가능.',
    keyRules: [
      '특별전보 대상자는 전보내신서에 희망교·희망구역 모두 미기재 (요령 p.4, 51)',
      '기준 제73조 8호는 동일교 근무 부부·형제자매·직계존비속 분리 포함',
    ],
  },
  {
    id: 'detail-committee-appendix',
    source: '인사관리세부기준',
    pdfRef: '세부기준 제68~69조·부칙 (p.25), 기준 부칙 (p.4·16)',
    chapter: '제4장 단위학교별 교원인사자문위원회 · 부칙',
    articleNo: '제68조~제69조 · 부칙',
    title: '교원인사자문위원회 및 2027.3.1. 시행 부칙',
    roles: ['공통'],
    summary: '각 단위학교 교원인사자문위원회 의무 설치·운영, 본 기준은 2027.3.1.부터 시행(개정 26.8.11.).',
    content:
      '각 학교에 교원인사자문위원회를 설치하고 교육공무원 인사관리규정 및 운영 지침에 따라 학교장이 운영한다. 부칙: 본 인사관리세부기준은 2027.3.1.부터 시행(개정 2026.8.11.), 기준에 명시되지 아니한 사항 중 관계 규정에 없는 것은 교육장(시교육청 기준은 교육감) 결재를 받아 시행한다.',
    keyRules: [
      '전보유예·전보특례 등 중요 사항은 반드시 교원인사자문위원회 자문 및 회의록 보관',
      '기준 시행일: 2027.3.1. (기준 2026.7.29. 개정 / 세부기준 2026.8.11. 개정)',
    ],
    is2027Amended: true,
    amendmentNote: '시행일 2027.3.1.로 현행화(기준 부칙 제1조 개정 26.7.29.)',
  },
  {
    id: 'guide-checklist-rules',
    source: '서류작성요령',
    pdfRef: '서류작성요령 p.4~6, p.32~33, p.41·57',
    chapter: 'I. 교원전보 서류 작성 개요 & 잠깐 확인',
    articleNo: '작성요령 핵심',
    title: '전보내신서 사전점검·희망지 기준·배제조건·제출 주의사항',
    roles: ['공통', '초등', '특수', '유치원', '보건', '영양', '사서', '수석'],
    summary: '노란색 표지(서식8), 스테이플러·클립 금지, 지원청 제출용 교사 날인 금지, 0명교도 NEIS 마감 필수.',
    content:
      '1) 교직수당가산금(1)은 2027.3.1. 기준 교육경력 30년 이상 & 만 55세 이상만 "예". 2) 희망학교: 초등 관내·청간 10교(서부 4구역, 타청 5구역), 초빙 1교, 특례 1·2·8항 1교 / 3·4·5·7항 5교, 유치원 15개원(구역 미기재), 영양 가능교 전부. 3) 전보내신서 지원청 제출용은 교장·교감만 날인(교사 날인본은 학교 보관). 4) 배제조건은 행정실 직원 포함 8촌 이내 친인척 쌍방 입력. 5) 전보대상자 0명인 학교도 NEIS 마감·제출 완료 필수.',
    keyRules: [
      '사송 시 K-에듀파인 전자발송 금지(비전자발송-인편 직인 출력본 제출)',
      '서식 1-4·1-5 충원계획표: 예시자료 삭제 후 A4 및 A3 확대본 모두 직인 제출',
      '제8조제3항 합산 시 9.1.자는 정기전보 미시행이므로 3.1.자 기준으로 도래시기 판정(요령 p.33)',
    ],
  },
];

export interface RoleGradePointSpec {
  role: TeacherRole;
  pdfRef: string;
  serviceLimit: Record<GradeLevel, number>;
  points: Record<GradeLevel, number[]>; // [1~2년미만, 2~3년미만, 3~4년미만, 4년이상]
  rankMethod: 'table9' | 'grade321' | 'grade3210';
  note: string;
}

export const ROLE_GRADE_POINT_SPECS: Record<TeacherRole, RoleGradePointSpec> = {
  초등: {
    role: '초등',
    pdfRef: '세부기준 제8~9조, <별표3> (p.2~3, 28)',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 3 },
    points: {
      가: [2, 4, 6, 8],
      나: [4, 8, 12, 16],
      다: [7, 14, 21, 21],
      라: [8, 16, 24, 24],
    },
    rankMethod: 'table9',
    note: '농어촌학교(가·나) 3년 이상 비정기 전보 가능(근무기간 준용 급지점).',
  },
  특수: {
    role: '특수',
    pdfRef: '세부기준 제22~25조 (p.11)',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 3 },
    points: {
      가: [2, 4, 6, 8],
      나: [4, 8, 12, 16],
      다: [7, 14, 21, 21],
      라: [8, 16, 24, 24],
    },
    rankMethod: 'table9',
    note: '특수학교·특수교육지원센터는 라급지. 특수교육순회교사 2년 이상 근무 시 24점 적용.',
  },
  유치원: {
    role: '유치원',
    pdfRef: '세부기준 제16~18조, <별표4> (p.8~9, 29)',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 3 },
    points: {
      가: [0.3, 0.5, 0.8, 1],
      나: [0.8, 1.5, 2.3, 3],
      다: [1.7, 3.3, 5, 5],
      라: [2.3, 4.7, 7, 7],
    },
    rankMethod: 'table9',
    note: '세부기준 제18조 급지점 적용, 희망유치원 15개(구역 미기재).',
  },
  유치원특수: {
    role: '유치원특수',
    pdfRef: '세부기준 제31~33조 (p.14)',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 3 },
    points: {
      가: [1, 2, 3, 4],
      나: [2, 4, 6, 8],
      다: [4, 8, 12, 12],
      라: [5, 10, 15, 15],
    },
    rankMethod: 'table9',
    note: '특수학교 다급지, 특수교육지원센터 라급지 적용. 순회교사 2년 이상 15점.',
  },
  보건: {
    role: '보건',
    pdfRef: '세부기준 제38~40조, <별표5> (p.16~17, 30)',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 2 },
    points: {
      가: [1.3, 2.5, 3.8, 5],
      나: [2.5, 5, 7.5, 10],
      다: [6, 12, 18, 18],
      라: [12.5, 25, 25, 25],
    },
    rankMethod: 'grade321',
    note: '가·나 4년, 다 3년, 라 2년 이상. 근평: 수(3), 우(2), 미 이하(1).',
  },
  영양: {
    role: '영양',
    pdfRef: '세부기준 제45~47조, <별표6> (p.19, 31)',
    serviceLimit: { 가: 3, 나: 3, 다: 3, 라: 2 },
    points: {
      가: [3.3, 6.7, 10, 10],
      나: [4.3, 8.7, 13, 13],
      다: [5.3, 10.7, 16, 16],
      라: [9.5, 19, 19, 19],
    },
    rankMethod: 'grade3210',
    note: '가·나·다 3년, 라 2년 이상. 근평: 수(3), 우(2), 미(1), 양(0).',
  },
  사서: {
    role: '사서',
    pdfRef: '세부기준 제51~53조, <별표7> (p.21~22, 32)',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 2 },
    points: {
      가: [1, 2, 3, 4],
      나: [2, 4, 6, 8],
      다: [4, 8, 12, 12],
      라: [7.5, 15, 15, 15],
    },
    rankMethod: 'grade321',
    note: '가·나 4년, 다 3년, 라 2년 이상. 근평: 수(3), 우(2), 미 이하(1).',
  },
  전문상담: {
    role: '전문상담',
    pdfRef: '중등교원·교육전문직원 인사관리기준 부칙 별도지침 · 서식 8-2',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 3 },
    points: {
      가: [2, 4, 6, 8],
      나: [4, 8, 12, 16],
      다: [7, 14, 21, 21],
      라: [8, 16, 24, 24],
    },
    rankMethod: 'grade3210',
    note: '중등교원·교육전문직원 인사관리기준 부칙 별도 지침에 따름(한글 서식 작성).',
  },
  수석: {
    role: '수석',
    pdfRef: '세부기준 제56~61조 (p.23)',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 3 },
    points: {
      가: [2, 4, 6, 8],
      나: [4, 8, 12, 16],
      다: [7, 14, 21, 21],
      라: [8, 16, 24, 24],
    },
    rankMethod: 'table9',
    note: '가산점·급지점은 제9조 준용, 내신순위점은 지원청에서 업적평가 평균으로 <별표9> 입력.',
  },
};

export interface OverlapMatrixCell {
  allowed: boolean | 'conditional';
  note: string;
}

/**
 * 초등교사 7x7 가산점 중복 여부 매트릭스 (서류작성요령 p.37, p.44 / 세부기준 제9조제2항제2호)
 */
export const OVERLAP_MATRIX_ITEMS = [
  { key: 'subject_teacher', label: '4) 교과전담' },
  { key: 'grade6_homeroom', label: '14) 6학년 담임' },
  { key: 'excellent_edu_legacy', label: '15) 교육활동우수(19.3.1.이전)' },
  { key: 'head_teacher', label: '16) 보직교사(18.3.1.이후)' },
  { key: 'school_violence', label: '17) 학폭담당' },
  { key: 'grade1_homeroom', label: '20) 1학년 담임(25.3.1.이후)' },
  { key: 'school_bus', label: '21) 통학차량 담당(27.3.1.이후)' },
] as const;

export const OVERLAP_MATRIX: Record<string, Record<string, OverlapMatrixCell>> = {
  subject_teacher: {
    excellent_edu_legacy: { allowed: false, note: '중복 불가' },
    head_teacher: { allowed: false, note: '중복 불가' },
    school_violence: { allowed: false, note: '중복 불가' },
  },
  grade6_homeroom: {
    excellent_edu_legacy: { allowed: false, note: '중복 불가' },
    head_teacher: { allowed: 'conditional', note: '18.3.1.~20.2.29. 불가 / 20.3.1.이후 가능(연 2점 상한)' },
    school_violence: { allowed: 'conditional', note: '19.3.1.~23.2.28. 불가 / 23.3.1.이후 가능(연 2점 상한)' },
    grade1_homeroom: { allowed: true, note: '가능(14호+20호 합산 3점 상한)' },
    school_bus: { allowed: true, note: '가능' },
  },
  excellent_edu_legacy: {
    subject_teacher: { allowed: false, note: '중복 불가' },
    grade6_homeroom: { allowed: false, note: '중복 불가' },
    head_teacher: { allowed: false, note: '중복 불가' },
    school_violence: { allowed: false, note: '중복 불가' },
  },
  head_teacher: {
    subject_teacher: { allowed: false, note: '중복 불가' },
    grade6_homeroom: { allowed: 'conditional', note: '18.3.1.~20.2.29. 불가 / 20.3.1.이후 가능(연 2점 상한)' },
    excellent_edu_legacy: { allowed: false, note: '중복 불가' },
    school_violence: { allowed: false, note: '중복 불가' },
    grade1_homeroom: { allowed: true, note: '가능(연 2점 상한)' },
    school_bus: { allowed: false, note: '중복 불가(2027.3.1. 신설)' },
  },
  school_violence: {
    subject_teacher: { allowed: false, note: '중복 불가' },
    grade6_homeroom: { allowed: 'conditional', note: '19.3.1.~23.2.28. 불가 / 23.3.1.이후 가능(연 2점 상한)' },
    excellent_edu_legacy: { allowed: false, note: '중복 불가' },
    head_teacher: { allowed: false, note: '중복 불가' },
    grade1_homeroom: { allowed: true, note: '가능(25.3.1.이후, 연 2점 상한)' },
    school_bus: { allowed: true, note: '가능' },
  },
  grade1_homeroom: {
    grade6_homeroom: { allowed: true, note: '가능(14호+20호 합산 3점 상한)' },
    head_teacher: { allowed: true, note: '가능(연 2점 상한)' },
    school_violence: { allowed: true, note: '가능(연 2점 상한)' },
    school_bus: { allowed: true, note: '가능' },
  },
  school_bus: {
    grade6_homeroom: { allowed: true, note: '가능' },
    head_teacher: { allowed: false, note: '중복 불가(2027.3.1. 신설)' },
    school_violence: { allowed: true, note: '가능' },
    grade1_homeroom: { allowed: true, note: '가능' },
  },
};

export interface RolePreferentialOption {
  id: string;
  label: string;
  score: number;
  pdfRef: string;
}

const COMMON_ELEM_PREFERENTIAL: RolePreferentialOption[] = [
  { id: 'national_merit', label: '국가유공자(본인·부모·배우자·자녀·자녀의 배우자)', score: 2, pdfRef: '세부기준 제9조②2)5) (p.4)' },
  { id: 'fallen_teacher', label: '순직교원 가족(부모·조부모·배우자·자녀·자녀의 배우자)', score: 2, pdfRef: '세부기준 제9조②2)5) (p.4)' },
  { id: 'allowance1', label: '2027.3.1. 현재 교직수당가산금(1) 지급 대상자(경력 30년↑ & 만 55세↑)', score: 1, pdfRef: '세부기준 제9조②2)5) (p.4)' },
  { id: 'disabled_or_elderly', label: '장애교사 본인·노부모 봉양(만 65세↑ 3년↑)·장애가족 부양', score: 1, pdfRef: '세부기준 제9조②2)5) (p.4)' },
  { id: 'child_1', label: '1자녀 부양자(2014.1.1. 이후 출생 포함)', score: 1, pdfRef: '세부기준 제9조②2)5) (p.4)' },
  { id: 'child_2', label: '2자녀 부양자(2014.1.1. 이후 출생 포함)', score: 2, pdfRef: '세부기준 제9조②2)5) (p.4)' },
  { id: 'child_3', label: '3자녀 이상 부양자(2014.1.1. 이후 출생 포함)', score: 3, pdfRef: '세부기준 제9조②2)5) (p.4)' },
  { id: 'pregnant_or_under2', label: '임신 중(26.12.31.)이거나 만 2세 미만(25.3.2. 이후 출생) 자녀 부양', score: 2, pdfRef: '세부기준 제9조②2)5) (p.4)' },
];

export const PREFERENTIAL_OPTIONS_BY_ROLE: Record<TeacherRole, RolePreferentialOption[]> = {
  초등: COMMON_ELEM_PREFERENTIAL,
  특수: COMMON_ELEM_PREFERENTIAL.map((o) => ({ ...o, pdfRef: '세부기준 제25조②2)4) (p.12)' })),
  유치원: COMMON_ELEM_PREFERENTIAL.map((o) => ({ ...o, pdfRef: '세부기준 제18조①→제9조 준용 (p.9)' })),
  유치원특수: COMMON_ELEM_PREFERENTIAL.map((o) => ({ ...o, pdfRef: '세부기준 제33조②2)3) (p.15)' })),
  수석: COMMON_ELEM_PREFERENTIAL.map((o) => ({ ...o, pdfRef: '세부기준 제58조②→제9조 준용 (p.23)' })),
  전문상담: COMMON_ELEM_PREFERENTIAL.map((o) => ({ ...o, pdfRef: '별도 지침 확인 (서식 8-2)' })),
  보건: [
    { id: 'disabled_family', label: '장애 가족(부모·자녀·배우자) 부양자(중증·동일세대)', score: 1, pdfRef: '세부기준 제40조②2)6) (p.18)' },
    { id: 'child_1', label: '1자녀 부양자(2014.1.1. 이후 출생 포함)', score: 0.5, pdfRef: '세부기준 제40조②2)6) (p.18)' },
    { id: 'child_2', label: '2자녀 부양자(2014.1.1. 이후 출생 포함)', score: 1, pdfRef: '세부기준 제40조②2)6) (p.18)' },
    { id: 'child_3', label: '3자녀 이상 부양자(2014.1.1. 이후 출생 포함)', score: 1.5, pdfRef: '세부기준 제40조②2)6) (p.18)' },
    { id: 'elderly_55', label: '고령자(2027.1.1. 기준 만 55세 이상)', score: 1, pdfRef: '세부기준 제40조②2)6) (p.18)' },
    { id: 'elderly_parent', label: '노부모 봉양자(만 65세↑ 3년↑ 동일세대)', score: 0.5, pdfRef: '세부기준 제40조②2)6) (p.18)' },
  ],
  영양: [
    { id: 'elderly_parent', label: '노부모 봉양자(2025.3.1. 이후 0.5 / 이전 1점)', score: 0.5, pdfRef: '세부기준 제47조②2)3) (p.20)' },
    { id: 'disabled_family', label: '장애 가족(부모·자녀·배우자) 부양자(중증·동일세대)', score: 1, pdfRef: '세부기준 제47조②2)3) (p.20)' },
    { id: 'child_3', label: '3자녀 이상 부양자(2014.1.1. 이후 출생 포함)', score: 1, pdfRef: '세부기준 제47조②2)3) (p.20)' },
  ],
  사서: [
    { id: 'disabled_family', label: '장애 가족(부모·자녀·배우자) 부양자(중증·동일세대)', score: 1, pdfRef: '세부기준 제53조②2)3) (p.22)' },
    { id: 'child_3', label: '3자녀 이상 부양자(2014.1.1. 이후 출생 포함)', score: 1, pdfRef: '세부기준 제53조②2)3) (p.22)' },
    { id: 'elderly_55', label: '고령자(2027.1.1. 기준 만 55세 이상)', score: 1, pdfRef: '세부기준 제53조②2)3) (p.22)' },
    { id: 'elderly_parent', label: '노부모 봉양자(만 65세↑ 3년↑ 동일세대)', score: 0.5, pdfRef: '세부기준 제53조②2)3) (p.22)' },
  ],
};

/**
 * 법령조회 탭용 직급별 전보우대 비교표 (세부기준 제9조·25조·33조·40조·47조·53조)
 */
export const PREFERENTIAL_OPTIONS = [
  { id: 'national_merit', label: '국가유공자(본인·부모·배우자·자녀·자녀의 배우자)', elemScore: 2, healthScore: 0, nutritionScore: 0, librarianScore: 0 },
  { id: 'fallen_teacher', label: '순직교원 가족(부모·조부모·배우자·자녀·자녀의 배우자)', elemScore: 2, healthScore: 0, nutritionScore: 0, librarianScore: 0 },
  { id: 'allowance1', label: '교직수당가산금(1) 지급 대상자(27.3.1. 경력 30년↑·만 55세↑)', elemScore: 1, healthScore: 0, nutritionScore: 0, librarianScore: 0 },
  { id: 'elderly_55', label: '고령자(2027.1.1. 기준 만 55세 이상)', elemScore: 0, healthScore: 1, nutritionScore: 0, librarianScore: 1 },
  { id: 'disabled_or_elderly', label: '장애교사 본인 (초등·특수·유치원·유특·수석)', elemScore: 1, healthScore: 0, nutritionScore: 0, librarianScore: 0 },
  { id: 'disabled_family', label: '장애 가족(부모·자녀·배우자) 부양자(중증·동일세대)', elemScore: 1, healthScore: 1, nutritionScore: 1, librarianScore: 1 },
  { id: 'elderly_parent', label: '노부모 봉양자(만 65세↑ 3년↑ 동일세대; 영양 25.3.1.부터 0.5)', elemScore: 1, healthScore: 0.5, nutritionScore: 0.5, librarianScore: 0.5 },
  { id: 'child_1', label: '1자녀 부양자(2014.1.1. 이후 출생 포함)', elemScore: 1, healthScore: 0.5, nutritionScore: 0, librarianScore: 0 },
  { id: 'child_2', label: '2자녀 부양자(2014.1.1. 이후 출생 포함)', elemScore: 2, healthScore: 1, nutritionScore: 0, librarianScore: 0 },
  { id: 'child_3', label: '3자녀 이상 부양자(2014.1.1. 이후 출생 포함)', elemScore: 3, healthScore: 1.5, nutritionScore: 1, librarianScore: 1 },
  { id: 'pregnant_or_under2', label: '임신 중이거나 만 2세 미만(2025.3.2. 이후 출생) 자녀 부양자', elemScore: 2, healthScore: 0, nutritionScore: 0, librarianScore: 0 },
];

export interface RoleBonusPreset {
  key: BonusCategoryKey;
  label: string;
  defaultScore: number;
  hasPeriod?: boolean;
  maxScore?: number;
  pdfRef: string;
}

const ELEM_BONUS_PRESETS: RoleBonusPreset[] = [
  { key: 'award', label: '1) 표창 (국무총리↑ 2 / 장관·교육감·교육장 1)', defaultScore: 1, maxScore: 2, pdfRef: '세부기준 제9조②2)1) (p.4)' },
  { key: 'sports', label: '2) 소년체전 유공 (전국 3·2·1.5 / 시도 1.5·1·0.5, 최상위 1종)', defaultScore: 1.5, maxScore: 3, pdfRef: '세부기준 제9조②2)2) (p.4)' },
  { key: 'subject_teacher', label: '4) 교과전담교사 (월 0.1, 22~24년 상한 2 / 22.2이전 상한 3)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)4) (p.4)' },
  { key: 'dispatch_relief', label: '6) 보결수업·교과전담·담임 파견 경력 (월 0.1, 상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)6) (p.4)' },
  { key: 'da_deferred_legacy', label: '7) 다급지 50% 초과 전보유예 (10.2.28. 이전 취득만, 연 0.5)', defaultScore: 0.5, hasPeriod: true, pdfRef: '세부기준 제9조②2)7) (p.4)' },
  { key: 'afterschool_care', label: '8) 방과후·돌봄 유공 (연 1점, 상한 3, 업무담당 27.2.28.한)', defaultScore: 1, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)8) (p.5)' },
  { key: 'yeongdo', label: '10) 서부 영도구 학교 근무 (관내전보만, 연 0.5, 유예중복불가)', defaultScore: 0.5, hasPeriod: true, pdfRef: '세부기준 제9조②2)10) (p.5)' },
  { key: 'edu_welfare', label: '11) 교육복지우선지원사업 담당 (연 1점, 상한 3, 8호중복금지)', defaultScore: 1, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)11) (p.5)' },
  { key: 'research_school', label: '12) 연구학교 운영 유공 (승진가산점 미부여, 연 1점, 상한 3)', defaultScore: 1, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)12) (p.5)' },
  { key: 'grade6_homeroom', label: '14) 6학년 담임경력 (월 0.1, 14호+20호 합산 상한 3)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)14) (p.5)' },
  { key: 'excellent_edu_legacy', label: '15) 교육활동 우수교사 (19.3.1. 이전 취득만, 연 1점, 상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)15) (p.5)' },
  { key: 'head_teacher', label: '16) 보직교사 경력 (월 0.1, 상한 3, 4·15·17·21호 중복금지)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)16) (p.5)' },
  { key: 'school_violence', label: '17) 학교폭력업무담당 (월 0.1, 상한 3, 4·15·16호 중복금지)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)17) (p.5~6)' },
  { key: 'new_school_prep', label: '18) 신설학교 개교업무 추진위원 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제9조②2)18) (p.6)' },
  { key: 'proactive_admin', label: '19) 적극행정 우수공무원 (최우수·우수, 1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제9조②2)19) (p.6)' },
  { key: 'grade1_homeroom', label: '20) 1학년 담임경력 (25.3.1.~ 월 0.1, 14호+20호 합산 상한 3)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)20) (p.6)' },
  { key: 'school_bus', label: '21) [2027신설] 통학차량 업무 담당 (27.3.1.~ 월 0.1, 상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제9조②2)21) (p.6)' },
  { key: 'merged_school', label: '22) [2027신설] 통합학교 업무 담당 (27.3.1.자 최초 1년, 연 1점)', defaultScore: 1.0, hasPeriod: true, maxScore: 1, pdfRef: '세부기준 제9조②2)22) (p.6)' },
];

export const BONUS_PRESETS_BY_ROLE: Record<TeacherRole, RoleBonusPreset[]> = {
  초등: ELEM_BONUS_PRESETS,
  수석: ELEM_BONUS_PRESETS.map((p) => ({ ...p, pdfRef: `세부기준 제58조②→제9조 준용 (${p.pdfRef})` })),
  전문상담: ELEM_BONUS_PRESETS,
  유치원: [
    { key: 'kinder_single_center', label: '1) 단설유치원 근무경력 (25.3.1.~ 연 1.5 / 이전 1점)', defaultScore: 1.5, hasPeriod: true, pdfRef: '세부기준 제18조①2)1) (p.9)' },
    { key: 'kinder_dispatch', label: '3) 시교육청(직속기관 포함) 파견 (월 0.1, 1호 중복금지)', defaultScore: 1.2, hasPeriod: true, pdfRef: '세부기준 제18조①2)3) (p.9)' },
    { key: 'kinder_inclusive', label: '4) 통합학급 담임 (특수학급 유 월0.03 상한1 / 무 월0.05 상한1.2)', defaultScore: 0.6, hasPeriod: true, maxScore: 1.2, pdfRef: '세부기준 제18조①2)4) (p.9)' },
    { key: 'kinder_new_school', label: '5) 신설유치원 근무경력 (첫해 전입자만, 월 0.1, 상한 2)', defaultScore: 1.2, hasPeriod: true, maxScore: 2, pdfRef: '세부기준 제18조①2)5) (p.9)' },
    { key: 'kinder_opening_prep', label: '6) 신설유치원 개원업무 추진위원 (1점, 5호 중복적용)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제18조①2)6) (p.10)' },
    { key: 'head_teacher', label: '7) 보직교사 경력 (월 0.1, 상한 3, 5·6호 불가 / 1호 연2점 상한)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제18조①2)7) (p.10)' },
    { key: 'kinder_single_class', label: '8) 단일학급(1학급) 근무경력 (19.3.1.~ 연 0.5)', defaultScore: 0.5, hasPeriod: true, pdfRef: '세부기준 제18조①2)8) (p.10)' },
    { key: 'kinder_class_reduction', label: '9) 학급감축으로 인한 전보 대상자 (2점)', defaultScore: 2.0, maxScore: 2, pdfRef: '세부기준 제18조①2)9) (p.10)' },
    { key: 'award', label: '제9조 준용) 표창 (국무총리↑ 2 / 장관·교육감·교육장 1)', defaultScore: 1.0, maxScore: 2, pdfRef: '세부기준 제18조①→제9조 (p.4)' },
    { key: 'yeongdo', label: '제9조 준용) 서부 영도구 근무 (관내 연 0.5)', defaultScore: 0.5, hasPeriod: true, pdfRef: '세부기준 제18조①→제9조 (p.5)' },
    { key: 'research_school', label: '제9조 준용) 연구학교 운영 유공 (연 1점, 상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제18조①→제9조 (p.5)' },
    { key: 'proactive_admin', label: '제9조 준용) 적극행정 우수공무원 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제18조①→제9조 (p.6)' },
  ],
  특수: [
    { key: 'award', label: '1) 표창 (국무총리↑ 2 / 장관·교육감·교육장 1)', defaultScore: 1.0, maxScore: 2, pdfRef: '세부기준 제25조②2)1) (p.11)' },
    { key: 'special_edu_career', label: '2) 특수학교·특수학급(연1) / 순회교사(월0.1) 경력 (상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)2) (p.11)' },
    { key: 'subject_teacher', label: '3) 특수학교 교과전담교사 (22~24년 월0.1, 상한 2 / 이전 3)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)3) (p.11)' },
    { key: 'afterschool_care', label: '5) 방과후·돌봄 유공 (연 1, 상한 3, 업무담당 27.2.28.한)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)5) (p.12)' },
    { key: 'yeongdo', label: '6) 서부 영도구 근무 (관내 연 0.5, 유예중복불가)', defaultScore: 0.5, hasPeriod: true, pdfRef: '세부기준 제25조②2)6) (p.12)' },
    { key: 'edu_welfare', label: '7) 교육복지우선지원사업 담당 (연 1, 상한 3, 5호중복금지)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)7) (p.12)' },
    { key: 'research_school', label: '8) 연구학교 운영 유공 (연 1, 상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)8) (p.12)' },
    { key: 'grade6_homeroom', label: '9) 특수학교 6학년 담임경력 (월 0.1, 9호+16호 상한 3)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)9) (p.12)' },
    { key: 'excellent_edu_legacy', label: '10) 교육활동 우수교사 (19.3.1. 이전만, 연 1, 상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)10) (p.13)' },
    { key: 'head_teacher', label: '11) 보직교사 경력 (월 0.1, 상한 3, 3호 중복금지)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)11) (p.13)' },
    { key: 'school_violence', label: '12) 학교폭력업무담당 (제9조 17호 준용, 월 0.1, 상한 3)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)12) (p.13)' },
    { key: 'new_school_prep', label: '13) 신설학교 개교업무 추진위원 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제25조②2)13) (p.13)' },
    { key: 'proactive_admin', label: '14) 적극행정 우수공무원 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제25조②2)14) (p.13)' },
    { key: 'special_crowded_class', label: '15) 과밀학급 담임 (26.3.1.~ 월 0.1, 상한 3)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)15) (p.13)' },
    { key: 'grade1_homeroom', label: '16) 특수학교 1학년 담임경력 (26.3.1.~ 월 0.1, 9+16 상한 3)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제25조②2)16) (p.13)' },
    { key: 'merged_school', label: '17) [2027신설] 통합학교 업무 담당 (연 1점)', defaultScore: 1.0, hasPeriod: true, maxScore: 1, pdfRef: '세부기준 제25조②2)17) (p.13)' },
  ],
  유치원특수: [
    { key: 'award', label: '1) 표창 (국무총리↑ 2 / 장관·교육감·교육장 1)', defaultScore: 1.0, maxScore: 2, pdfRef: '세부기준 제33조②2)1) (p.15)' },
    { key: 'special_edu_career', label: '2) 특수학교·학급(연1) / 순회(월0.1) 경력 (상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제33조②2)2) (p.15)' },
    { key: 'yeongdo', label: '4) 서부 영도구 유치원 근무 (관내 연 0.5)', defaultScore: 0.5, hasPeriod: true, pdfRef: '세부기준 제33조②2)4) (p.15)' },
    { key: 'research_school', label: '5) 연구학교 운영 유공 (연 1점, 상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제33조②2)5) (p.15)' },
    { key: 'kinder_single_center', label: '6) 단설유치원 근무경력 (연 1점)', defaultScore: 1.0, hasPeriod: true, pdfRef: '세부기준 제33조②2)6) (p.15)' },
    { key: 'kinder_dispatch', label: '7) 시교육청 파견 (월 0.1, 6호 중복금지)', defaultScore: 1.2, hasPeriod: true, pdfRef: '세부기준 제33조②2)7) (p.15)' },
    { key: 'kinder_new_school', label: '8) 신설유치원 근무경력 (첫해 전입만, 월 0.1, 상한 2)', defaultScore: 1.2, hasPeriod: true, maxScore: 2, pdfRef: '세부기준 제33조②2)8) (p.15)' },
    { key: 'kinder_opening_prep', label: '9) 개원업무 추진위원 (1점, 8호 중복적용)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제33조②2)9) (p.16)' },
    { key: 'head_teacher', label: '10) 보직교사 경력 (월 0.1, 상한 3, 8·9호 중복금지)', defaultScore: 1.2, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제33조②2)10) (p.16)' },
    { key: 'proactive_admin', label: '11) 적극행정 우수공무원 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제33조②2)11) (p.16)' },
    { key: 'special_crowded_class', label: '12) 과밀학급 담임 (26.3.1.~ 월 0.1, 상한 2점)', defaultScore: 1.2, hasPeriod: true, maxScore: 2, pdfRef: '세부기준 제33조②2)12) (p.16)' },
    { key: 'kinder_class_reduction', label: '13) 학급감축으로 인한 전보 대상자 (2점)', defaultScore: 2.0, maxScore: 2, pdfRef: '세부기준 제33조②2)13) (p.16)' },
  ],
  보건: [
    { key: 'health_dual_school', label: '1) 2개교 겸임 근무(분교 순회 포함, 연 1점, 상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제40조②2)1) (p.17)' },
    { key: 'award', label: '2) 표창 (국무총리↑ 2 / 장관·교육감·교육장 1)', defaultScore: 1.0, maxScore: 2, pdfRef: '세부기준 제40조②2)2) (p.17)' },
    { key: 'health_research_perf', label: '3) 연구실적 (전국 1·2등급 2 / 3등급 1 / 시도 1, 최상위 1종)', defaultScore: 1.0, maxScore: 2, pdfRef: '세부기준 제40조②2)3) (p.17)' },
    { key: 'health_research_spec', label: '4) 보건관련 연구·건강검사·흡연예방(연1) / 그외 연구(연0.5, 상한3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제40조②2)4) (p.17)' },
    { key: 'health_large_school', label: '5) 32학급↑ 또는 학생 800명↑ 학교 (25.3.1.~ 연 0.5)', defaultScore: 0.5, hasPeriod: true, pdfRef: '세부기준 제40조②2)5) (p.17)' },
    { key: 'health_infectious', label: '7) 감염병관리체계 보고학교 (17.3~23.2 취득만, 연 1)', defaultScore: 1.0, hasPeriod: true, pdfRef: '세부기준 제40조②2)7) (p.18)' },
    { key: 'excellent_edu_legacy', label: '8) 교육활동 우수교사 (19.3.1. 이전만, 연 1, 상한 3)', defaultScore: 1.0, hasPeriod: true, maxScore: 3, pdfRef: '세부기준 제40조②2)8) (p.18)' },
    { key: 'health_society', label: '9) 보건(성)교육연구회 활동 (22.3.1.~ 연 1, 상한 2)', defaultScore: 1.0, hasPeriod: true, maxScore: 2, pdfRef: '세부기준 제40조②2)9) (p.18)' },
    { key: 'proactive_admin', label: '10) 적극행정 우수공무원 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제40조②2)10) (p.18)' },
    { key: 'health_new_school', label: '11) 신설 학교 근무경력 (23.3.1.~ 최초 1년만 0.5점)', defaultScore: 0.5, hasPeriod: true, maxScore: 0.5, pdfRef: '세부기준 제40조②2)11) (p.18)' },
  ],
  영양: [
    { key: 'award', label: '1) 표창 (국무총리↑ 1점 / 장관·교육감·교육장 0.5점, 23.3.~)', defaultScore: 0.5, maxScore: 1, pdfRef: '세부기준 제47조②2)1) (p.19)' },
    { key: 'research_school', label: '2) 급식관련 연구학교 (연 1점)', defaultScore: 1.0, hasPeriod: true, pdfRef: '세부기준 제47조②2)2) (p.20)' },
    { key: 'nutrition_new_facility', label: '2) 급식시설 신설학교 (23.3.1.~ 2점 / 이전 1점)', defaultScore: 2.0, maxScore: 2, pdfRef: '세부기준 제47조②2)2) (p.20)' },
    { key: 'nutrition_modern', label: '2) 급식시설 현대화 학교 (급식개시 3개월↑ 근무 시 1점)', defaultScore: 1.0, hasPeriod: true, maxScore: 1, pdfRef: '세부기준 제47조②2)2) (p.20)' },
    { key: 'nutrition_ra_deferred_legacy', label: '2) 라급지 전보유예 경력 (11.3.1. 전입자 폐지, 2점)', defaultScore: 2.0, pdfRef: '세부기준 제47조②2)2) (p.20)' },
    { key: 'nutrition_shared', label: '2) 공동급식교(공동관리교 포함, 연 0.5점)', defaultScore: 0.5, hasPeriod: true, pdfRef: '세부기준 제47조②2)2) (p.20)' },
    { key: 'nutrition_2_3_meals', label: '2) 2·3식 급식학교 근무 (연 2점 / 2인배치교 연 1점)', defaultScore: 2.0, hasPeriod: true, pdfRef: '세부기준 제47조②2)2) (p.20)' },
    { key: 'nutrition_direct_switch', label: '2) 급식시설 직영전환 학교 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제47조②2)2) (p.20)' },
    { key: 'nutrition_kinder_incl', label: '2) 유치원 포함 급식교 (25.3.1.~ 연 0.3 / 23~25.2 연 0.5)', defaultScore: 0.3, hasPeriod: true, pdfRef: '세부기준 제47조②2)2) (p.20)' },
    { key: 'nutrition_dispatch', label: '4) 학교급식 시교육청 파견 (19.3.1.~ 월 0.2점)', defaultScore: 2.4, hasPeriod: true, pdfRef: '세부기준 제47조②2)4) (p.20)' },
    { key: 'proactive_admin', label: '5) 적극행정 우수공무원 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제47조②2)5) (p.20)' },
  ],
  사서: [
    { key: 'award', label: '1) 표창 (국무총리↑ 1점 / 장관·교육감·교육장 0.5점, 26.3.~)', defaultScore: 0.5, maxScore: 1, pdfRef: '세부기준 제53조②2)1) (p.22)' },
    { key: 'librarian_large', label: '2) 40학급↑ 또는 학생 1,000명↑ 학교 (연 0.5점)', defaultScore: 0.5, hasPeriod: true, pdfRef: '세부기준 제53조②2)2) (p.22)' },
    { key: 'librarian_reading_env', label: '2) 독서환경개선사업 학교 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제53조②2)2) (p.22)' },
    { key: 'librarian_new_school', label: '2) 신설 학교 근무경력 (최초 1년만 1점)', defaultScore: 1.0, hasPeriod: true, maxScore: 1, pdfRef: '세부기준 제53조②2)2) (p.22)' },
    { key: 'librarian_research_school', label: '2) [2027신설] 연구학교 근무 (독서 연0.5/그외 연0.3, 상한 1, 27.3.~)', defaultScore: 0.5, hasPeriod: true, maxScore: 1, pdfRef: '세부기준 제53조②2)2) (p.22)' },
    { key: 'proactive_admin', label: '4) 적극행정 우수공무원 (1점)', defaultScore: 1.0, maxScore: 1, pdfRef: '세부기준 제53조②2)4) (p.22)' },
  ],
};

export const HOPE_INPUT_RULES = [
  { target: '관내정기전보자(초등)', intraSchool: '10교', intraZone: '4개(타청 5개)', interSchool: '-', interZone: '-', note: '서부교육지원청은 4구역 모두 입력 (요령 p.4)' },
  { target: '청간정기·비정기전보자(초등)', intraSchool: '-', intraZone: '-', interSchool: '10교', interZone: '5개(서부 4개)', note: '청간 시 관내 전보내신서 별도 확인 (요령 p.4)' },
  { target: '수석·특수·사서·보건·영양·상담', intraSchool: '10교(영양:가능교 전부)', intraZone: '5개(서부 4개)', interSchool: '가능교 수', interZone: '5개(서부 4개)', note: '한글파일 작성(NEIS 미입력), 영양은 청간 시에도 관내 기입' },
  { target: '초빙(다행복·IB인증학교 포함)', intraSchool: '1교', intraZone: '-', interSchool: '(1교)', interZone: '-', note: '관내·청간 중 택1 (요령 p.4, 51)' },
  { target: '전보특례 ①, ②, ⑧항(영어·발명·운동부·신설·3자녀)', intraSchool: '1교', intraZone: '-', interSchool: '-', interZone: '-', note: '교육지원청 사전협의 필수 (세부기준 제12조)' },
  { target: '전보특례 ③, ④, ⑤, ⑦항(통폐합·감축·가족분리·중증장애)', intraSchool: '5교', intraZone: '-', interSchool: '-', interZone: '-', note: '③·⑦ 사전협의, ⑤ 동급지이하(라→다이하)&가산점교 불가' },
  { target: '유치원·유치원특수(정기·청간)', intraSchool: '15개원', intraZone: '미기재', interSchool: '15개원', interZone: '미기재', note: '한글파일 서식8-6 작성, 특례는 제20조 ①·③·④·⑥항' },
  { target: '특별전보(제67조)', intraSchool: '미기재', intraZone: '미기재', interSchool: '-', interZone: '-', note: '인사위원회 심의 후 배치 (요령 p.4, 51)' },
];
