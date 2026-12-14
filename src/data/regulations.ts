import { GradeLevel, RegulationArticle, TeacherRole } from '../types/transfer';

export const REGULATION_ARTICLES: RegulationArticle[] = [
  {
    id: 'detail-art7',
    source: '인사관리세부기준',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제7조',
    title: '인사 급지 및 급지 조정 적용 원칙',
    roles: ['초등', '특수', '공통'],
    summary: '급지 상향 시 기존 전입자는 종전 급지, 하향 시 당해연도 전보자부터 조정 급지 적용(하향은 1년 예고).',
    content:
      '① 인사 급지는 가, 나, 다, 라 급지로 구분하며 <별표3>과 같다. ② 인사 급지가 상향 조정된 경우에는 조정되기 이전에 전입된 자는 전입 당시의 급지를 적용하고, 하향 조정된 경우에는 당해연도 전보자부터 조정된 급지를 적용한다.(단, 폐교와 연계하여 신설 학교로 전보특례하여 근무하는 경우에는 이전 학교 급지를 적용할 수 있다.) ③ 상향은 당해연도부터, 하향은 1년 예고기간 후 적용한다.',
    keyRules: [
      '2027 상향: 부민(나→가), 온샘(나→가), 부암(다→나), 구포(다→나) → 기존 근무자는 종전 급지 적용',
      '2027 하향: 덕양(가→나), 성남(나→다) → 2027.3.1. 전보자부터 조정 급지 적용',
      '2028 하향예고: 옥천·오륙도·연천(가→나), 대남·남산·청룡·토현(나→다), 감천·신촌(다→라)',
    ],
  },
  {
    id: 'detail-art8',
    source: '인사관리세부기준',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제8조',
    title: '전보 대상, 50% 제한 및 전임교 경력 합산',
    roles: ['초등', '특수'],
    summary: '가·나 급지 4년, 다·라 급지 3년 이상. 당해 학교 전 교사 50% 초과 금지(특수교사는 50% 초과 가능).',
    content:
      '① 가·나 급지 4년, 다·라 급지 3년 이상 근무자. 3월 중 발령은 3.1.자 발령 간주. 휴직·파견·직위해제는 제외하되 육아휴직은 6개월까지 희망 시 합산(2022.3.1. 이후 기간). 시교육청 관내 파견 및 6개월 이내 파견은 합산. 농어촌학교(가·나) 3년 이상 근무 시 비정기 전보 가능. ② 전보대상자는 당해 학교 전 교사의 50% 초과 금지(경합 시 전출희망자 많으면 장기근무자·교육경력·생년월일 순, 유보희망자 많으면 단기근무자·교육경력·생년월일 순). ③ 과원 전보 또는 타교 복직·복귀자는 최초 정기전보 도래 시 1회에 한해 전임교 근무경력 합산 가능(단, 교육력 제고 학교 간 전보는 의무 합산).',
    keyRules: [
      '가·나 4년 / 다·라 3년 이상 (농어촌 가·나 3년 비정기 가능)',
      '육아휴직 6개월까지 본인 희망에 따라 근무기간 합산(2022.3.1. 이후)',
      '제8조제3항 과원·타교복직 전임교 경력 합산 시 전임교·현임교 중 낮은 급지점 적용',
      '다행복학교·IB인증학교 신규 지정 첫해 1년 이상 근무자 3명 이내 비정기 관내전출 가능',
    ],
  },
  {
    id: 'detail-art9-rank',
    source: '인사관리세부기준',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제9조 제1항~제2항1호',
    title: '전보 사정 원칙, 급지점 및 근무평정 순위점',
    roles: ['초등', '특수', '공통'],
    summary: '2027.3.1. 전보는 2025년·2024년 근평 평균 적용(동점 시 생년월일 빠른 자 우선).',
    content:
      '① 전보 사정 점수 순위로 전보하며 동점 시 생년월일이 빠른 자 → 전임교 급지점 상위자 → 가산점 상위자 → 근무평정 순위점 상위자 순. ② 급지점은 가(2/4/6/8), 나(4/8/12/16), 다(7/14/21), 라(8/16/24) 적용. 근무평정 순위점은 최근 2년간(2025, 2024 근평 평균; 2026.2.28.자 및 2025.2.28.자 총괄표) 기준이며 2년 미만 근무자는 피평정기간만, 현임교 근평이 전혀 없으면 최하점 85점 적용.',
    keyRules: [
      '초등·특수·유치원: <별표9> 순위/총인원 배점표 적용(23.7~20.7점)',
      '보건·영양·사서·상담: 수(3), 우(2), 미(1), 양(0/미이하 1) 기준(서식8-3~8-5 확인)',
      '근평 평균 소수점 셋째자리까지 기재(넷째자리 반올림), 동점 시 순위는 학교장이 결정',
    ],
  },
  {
    id: 'detail-art9-bonus',
    source: '인사관리세부기준',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제9조 제2항2호',
    title: '초등교사 가산점 및 2027학년도 신설·개정 사항',
    roles: ['초등'],
    summary: '만 6개월 이상 1년 간주, 전보우대 중복 불가, 방과후 유공 2027.2.28. 종료, 통학차량·통합학교 신설.',
    content:
      '가산점은 표창(최상위 1종), 소년체전(최상위 1종), 교과전담(월 0.1, 22.3~24.2 상한 2점/이전 3점), 전보우대 8종(중복 불가), 방과후·돌봄 유공(방과후 담당교사는 2027.2.28. 취득분까지 인정), 서부 영도구 근무(연 0.5점, 유예가산점 중복불가, 관내만), 교육복지(연 1점, 방과후 중복금지), 연구학교(연 1점), 6학년·1학년 담임(월 0.1, 합산 상한 3점), 보직(월 0.1), 학폭(월 0.1), 통학차량 담당(신설, 2027.3.1. 이후 교당 1명 월 0.1, 보직 중복금지), 통합학교 담당(신설, 2027.3.1.자 최초 1년 교당 2명 이내 연 1점).',
    keyRules: [
      '[2027 개정] 방과후학교 유공(업무담당): 2027.2.28. 이전 취득 가산점만 인정',
      '[2027 신설] 통학차량 업무 담당교사(21호): 2027.3.1. 이후, 교당 1명, 월 0.1(상한 3점), 보직(16호) 중복금지',
      '[2027 신설] 통합학교 업무 담당교사(22호): 2027.3.1.자 통·폐합 최초 1년, 교당 2명 이내, 연 1점',
      '1·6학년 담임과 보직/학폭 중복 시 연 2점 초과 불가(NEIS에서 환산점 직접 1.000 등으로 조정 필수)',
    ],
    is2027Amended: true,
    amendmentNote: '2027.3.1.자부터 통학차량(21호)·통합학교(22호) 가산점 신설 및 방과후 유공 일몰(27.2.28.한)',
  },
  {
    id: 'detail-art10',
    source: '인사관리세부기준',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제10조',
    title: '전보유예 사유 및 보관 서류',
    roles: ['초등', '특수', '공통'],
    summary: '50% 초과, 중증장애자녀 동일교, 정년 1년6월 이내, 교내어린이집·병설유치원 위탁, 운동부, 원도심·서부산권 학교운영.',
    content:
      '본인 희망에 따라 학교장 제청으로 유예 가능: 1. 중증장애자녀 동일교(자녀 재학기간), 3. 정년 1년 6월 이내, 4. 교내 어린이집·공립유치원 자녀 위탁(2026.12.31. 확정 포함 2년, 셋째 자녀 +1년), 5. 학교운동부 지도교사(교육청 승인 교기, 1년), 6. 원도심(동·서·중·영도구)·서부산권(강서·북·사상·사하구) 학교 운영 필요 교사(교당 1명, 1년).',
    keyRules: [
      '전보유예원(서식 3-1) 및 증빙서류(장애증명서/재원증명서/인사자문위 회의록)는 학교 보관',
      '교육행정데이터통합관리 제출 및 공문(서식 3) 기한 내 제출(11.20. 마감)',
    ],
  },
  {
    id: 'detail-art12',
    source: '인사관리세부기준',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제12조',
    title: '전보특례 종류, 희망교 제한 및 사전협의',
    roles: ['초등', '특수', '수석'],
    summary: '영어(가→가 금지)·발명·운동부·신설교·3자녀는 1희망, 통폐합·학급감축·가족분리·중증장애는 5희망.',
    content:
      '교원인사자문위원회 자문을 거쳐 학교장 요청으로 관내 전보특례 가능: ①영어교과전담(가→가 금지), ⑤발명교실, ⑧학교운동부 지도교사, ②항 신설교 개교업무 추진위원, ③학교 통·폐합·휴·폐교, ④학교 분리·학급감축 과원(동급지 이하, 라→다 이하), ⑤항 동일교 가족 분리(동급지 이하, 라→다 이하, 가산점 학교 불가), ⑦항 중증장애자녀 부양, ⑧항 3자녀 이상 부양(초등: 2009.1.1. 이후 출생 자녀 1명 포함 3자녀 이상).',
    keyRules: [
      '①, ②, ⑧항: 희망교 1개만 입력(구역 미기재), 교육지원청 사전협의 필수',
      '③, ④, ⑤, ⑦항: 희망교 5순위까지 입력(구역 미기재)',
      '⑤항 가족분리: 동급지 이하(라급지는 다급지 이하), 가산점 부여 학교 불가',
    ],
  },
  {
    id: 'detail-art13',
    source: '인사관리세부기준',
    chapter: '제3장 제1절 초등교사 전보',
    articleNo: '제13조',
    title: '교육지원청 간 전보(청간전보) 제한 및 명부 순위',
    roles: ['초등', '특수', '유치원', '보건', '영양', '사서', '전문상담', '수석'],
    summary: '2018.3.1. 이후 신규임용자와 비정기 청간 전보자는 최초 정기전보 도래 전 청간전보 불가.',
    content:
      '① 비정기 청간 전보자와 2018.3.1. 이후 신규임용 된 교사는 최초 정기전보 시기 이전에 청간전보를 희망할 수 없다. ③ 청간전보 명부 순위: 1. 3자녀 이상 부양자 또는 중증 장애 자녀 부양자, 2. 희망 교육지원청 관내 계속 장기거주자(초본 노란 형광펜 확인), 3. 관내 장기근속자(특수·국립·휴직·파견·직위해제 제외), 4. 생년월일이 빠른 자.',
    keyRules: [
      '3자녀 기준: 초등·수석은 2009.1.1. 이후 출생 1명 포함 / 유치원·특수·보건·영양·사서·상담은 2018.1.1. 이후 출생 또는 초2 이하 1명 포함',
      '재청간전보 시: 직전 청간전보된 시점부터 희망청 거주기간 산정(2015.3.1. 이후)',
      '징계위원회 회부 중인 교사는 징계절차 종료 전까지 청간전보 불가',
    ],
  },
  {
    id: 'detail-kinder',
    source: '인사관리세부기준',
    chapter: '제3장 제2절·제4절 유치원교사 전보',
    articleNo: '제16조~제36조',
    title: '유치원·유치원특수 교사 전보 기준 및 2027 개정',
    roles: ['유치원', '유치원특수'],
    summary: 'NEIS 미사용(한글 서식 8-6 작성), 희망유치원 15개(구역 미기재), 공동전보 유치원 및 특수학급 50% 초과 허용 신설.',
    content:
      '유치원·유치원특수교사는 NEIS 입력 없이 서식 8-6 한글문서로 작성하여 제출. 관내·청간 모두 전입 가능 유치원 15개 입력, 희망구역 미기재. 단설유치원 근무경력 2025.3.1. 이후 1년 1.5점(특수는 1점). 2027 신설: 공동전보유치원 전보 지침 적용(제21조제2항), 유치원 특수학급 담당교사 50% 초과 허용(제32조제3호).',
    keyRules: [
      '서식 8-6 한글작성 필수(수기 금지), 희망유치원 15개, 구역 미기재',
      '전보특례: 제20조 ①, ③, ④, ⑥항 적용',
      '[2027 신설] 유치원 특수학급 담당 교사도 50% 초과 허용 및 공동전보유치원 운영',
    ],
    is2027Amended: true,
    amendmentNote: '공동전보유치원 근거 신설(제21조②) 및 유치원 특수학급 50% 초과 허용(제32조③)',
  },
  {
    id: 'detail-special',
    source: '인사관리세부기준',
    chapter: '제3장 제3절 초등 특수교사 전보',
    articleNo: '제22조~제29조',
    title: '초등 특수교사 전보(교류·50%예외·과밀학급)',
    roles: ['특수'],
    summary: '특수학교·지원센터 라급지, 50% 초과 가능, 정기전보자는 지원센터 빈자리 10희망 내 기재, 과밀학급 월 0.1점.',
    content:
      '특수학교와 특수교육지원센터는 라급지(2년 이상 순회교사 24점). 현임교 2년 이상 시 특수학교·지원센터 비정기 교류 신청 가능. 제8조제2항에도 불구하고 당해 학교 특수학급 담당 교사의 50% 초과 가능. 복수자격교사는 인사담당·특수교육담당 장학사와 사전협의 후 특수학급교사 여부(예/아니오) 선택. 2026.3.1.부터 법정정원 초과 과밀학급 담임 월 0.1점(한시적 기간제 배치학급 제외).',
    keyRules: [
      '특수학급 교사(신규 포함) 정기전보대상자는 특수교육지원센터 빈자리 있을 시 10희망 내 반드시 기재(특수학교는 7희망)',
      '특수학급 교사가 특수학교로 전보 시 서식1-1 전보종류: 특례, 비고: 교류',
      '서식 1-2, 1-3 비고란에 반드시 "특수" 또는 "특수(교류)" 기재',
    ],
  },
  {
    id: 'detail-health-nut-lib',
    source: '인사관리세부기준',
    chapter: '제3장 제5절~제8절 비교과·수석',
    articleNo: '제37조~제61조',
    title: '보건·영양·사서·수석교사 전보 및 내신순위점 차이',
    roles: ['보건', '영양', '사서', '수석'],
    summary: 'NEIS 미사용(한글 서식 8-1, 8-3~8-5), 보건·영양·사서는 근평 수/우/미/양 점수 적용, 사서 연구학교 가산점 신설.',
    content:
      '보건(가·나 4년, 다 3년, 라 2년), 영양(가·나·다 3년, 라 2년), 사서(가·나 4년, 다 3년, 라 2년), 수석(가·나 4년, 다·라 3년). 보건·영양·사서·상담은 NEIS 입력 없이 한글파일 작성. 내신순위점은 2024·2025 근평 평균을 등급점수(보건·사서: 수3/우2/미이하1, 영양: 수3/우2/미1/양0)로 환산. 수석교사는 지원청이 업적평가 평균으로 <별표9> 입력.',
    keyRules: [
      '영양교사 희망교: 관내·관외 기입가능학교 희망순 모두 기입(1·2·3군 번호 표기) + 구역 5개 모두 기입',
      '영양교사 청간전보 시에도 관내전보 란 반드시 기입',
      '[2027 신설] 사서교사 연구학교 근무경력 가산점 신설(독서교육 연0.5 / 그 외 연0.3, 상한 1점, 2027.3.1.부터)',
      '[2027 신설] 보건교사 32학급 이상 또는 학생수 800명 이상(2025.3.1. 이후 연 0.5점, 2인배치교 유예 제외)',
    ],
    is2027Amended: true,
    amendmentNote: '사서교사 연구학교 근무경력 가산점 신설(제53조②2))',
  },
  {
    id: 'main-art66-vp',
    source: '인사관리기준',
    chapter: '제4장 제8절 교(원)장·교(원)감 전보',
    articleNo: '제62조~제66조 / 제67조',
    title: '교(원)감 전보 및 특별전보(제67조)',
    roles: ['교감', '공통'],
    summary: '교(원)감 현임교 2~3년 근무자 대상(서식7 별도 제출), 특별전보 대상자는 희망교 미기재.',
    content:
      '교(원)감 전보대상자는 현임교 2년 이상 3년 근무자(증치 교감 예외, 학교 실정·통폐합·수급사정 예외; 2027 개정으로 "학교 실정" 명료화). 교(원)감 인적사항 및 희망조사서(서식7)는 근평을 기입하지 않고 별도 작성하여 유·초등담당(팀장)으로 제출. 특별전보(세부기준 제67조, 기준 제73조)는 인사위원회 심의를 거치며 희망교를 기재하지 않는다.',
    keyRules: [
      '서식 7 교(원)감 인적사항 및 희망 조사서: 근평란 기입 금지, 생활담당/교무담당 구분 희망 선택',
      '제67조 특별전보(징계, 직위해제 후 복직, 직무수행능력 부족 등): 희망교 미기재',
      '제67조의1 긴급전보: 국민권익위 요구 또는 교권침해 피해 교원 희망 근무지 우선 전보',
    ],
    is2027Amended: true,
    amendmentNote: '교(원)감 전보 예외사유에 "학교 실정" 명료화 및 부칙 시행일 2027.3.1. 현행화',
  },
];

export interface RoleGradePointSpec {
  role: TeacherRole;
  serviceLimit: Record<GradeLevel, number>; // 정기전보 소요연한
  points: Record<GradeLevel, number[]>;   // [1~2년미만, 2~3년미만, 3~4년미만, 4년이상]
  rankMethod: 'table9' | 'grade321' | 'grade3210';
  note: string;
}

export const ROLE_GRADE_POINT_SPECS: Record<TeacherRole, RoleGradePointSpec> = {
  초등: {
    role: '초등',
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
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 3 },
    points: {
      가: [1, 2, 3, 4],
      나: [2, 4, 6, 8],
      다: [4, 8, 12, 12],
      라: [5, 10, 15, 15],
    },
    rankMethod: 'table9',
    note: '세부기준 제33조 급지점 적용(특수학교 다급지, 지원센터 라급지). 순회교사 2년 이상 15점.',
  },
  보건: {
    role: '보건',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 2 },
    points: {
      가: [1.3, 2.5, 3.8, 5],
      나: [2.5, 5, 7.5, 10],
      다: [6, 12, 18, 18],
      라: [12.5, 25, 25, 25],
    },
    rankMethod: 'grade321',
    note: '라급지 2년 이상 전보. 근평: 수(3), 우(2), 미 이하(1).',
  },
  영양: {
    role: '영양',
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
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 2 },
    points: {
      가: [1, 2, 3, 4],
      나: [2, 4, 6, 8],
      다: [4, 8, 12, 12],
      라: [7.5, 15, 15, 15],
    },
    rankMethod: 'grade321',
    note: '라급지 2년 이상 전보. 근평: 수(3), 우(2), 미 이하(1).',
  },
  전문상담: {
    role: '전문상담',
    serviceLimit: { 가: 4, 나: 4, 다: 3, 라: 3 },
    points: {
      가: [2, 4, 6, 8],
      나: [4, 8, 12, 16],
      다: [7, 14, 21, 21],
      라: [8, 16, 24, 24],
    },
    rankMethod: 'grade3210',
    note: '별도 지침 적용(중등교원·교육전문직원 인사관리기준 부칙에 의한 별도 지침 확인).',
  },
  수석: {
    role: '수석',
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

export const PREFERENTIAL_OPTIONS = [
  { id: 'national_merit', label: '국가유공자(본인·부모·배우자·자녀·자녀의 배우자)', elemScore: 2, healthScore: 0, nutritionScore: 0, librarianScore: 0 },
  { id: 'fallen_teacher', label: '순직교원 가족(부모·조부모·배우자·자녀·자녀의 배우자)', elemScore: 2, healthScore: 0, nutritionScore: 0, librarianScore: 0 },
  { id: 'allowance1', label: '2027.3.1. 현재 교직수당가산금(1) 지급 대상자(경력30년↑ & 만55세↑)', elemScore: 1, healthScore: 1, nutritionScore: 0, librarianScore: 1 },
  { id: 'disabled_or_elderly', label: '장애교사 본인·노부모 봉양(만65세↑ 3년↑ 동일세대)·장애가족 부양', elemScore: 1, healthScore: 1, nutritionScore: 1, librarianScore: 1 },
  { id: 'child_1', label: '1자녀 부양자(2014.1.1. 이후 출생 포함)', elemScore: 1, healthScore: 0.5, nutritionScore: 0, librarianScore: 0 },
  { id: 'child_2', label: '2자녀 부양자(2014.1.1. 이후 출생 포함)', elemScore: 2, healthScore: 1, nutritionScore: 0, librarianScore: 0 },
  { id: 'child_3', label: '3자녀 이상 부양자(2014.1.1. 이후 출생 포함)', elemScore: 3, healthScore: 1.5, nutritionScore: 1, librarianScore: 1 },
  { id: 'pregnant_or_under2', label: '임신 중이거나 만 2세 미만(2025.3.2. 이후 출생) 자녀 부양자', elemScore: 2, healthScore: 0, nutritionScore: 0, librarianScore: 0 },
];

export const HOPE_INPUT_RULES = [
  { target: '관내정기전보자(초등)', intraSchool: '10교', intraZone: '4개(타청 5개)', interSchool: '-', interZone: '-', note: '서부교육지원청은 4구역 모두 입력' },
  { target: '청간정기·비정기전보자(초등)', intraSchool: '-', intraZone: '-', interSchool: '10교', interZone: '5개(서부 4개)', note: '청간 시 관내 전보내신서 별도 확인' },
  { target: '수석·특수·사서·보건·영양·상담', intraSchool: '10교(영양:가능교 전부)', intraZone: '5개(서부 4개)', interSchool: '가능교 수', interZone: '5개(서부 4개)', note: '한글파일 작성(NEIS 미입력), 영양은 청간 시에도 관내 기입' },
  { target: '초빙(다행복·IB인증학교 포함)', intraSchool: '1교', intraZone: '-', interSchool: '(1교)', interZone: '-', note: '관내·청간 중 택1' },
  { target: '전보특례 ①, ②, ⑧항(영어·발명·운동부·신설·3자녀)', intraSchool: '1교', intraZone: '-', interSchool: '-', interZone: '-', note: '교육지원청 사전협의 필수' },
  { target: '전보특례 ③, ④, ⑤, ⑦항(통폐합·감축·가족분리·중증장애)', intraSchool: '5교', intraZone: '-', interSchool: '-', interZone: '-', note: '③·⑦ 사전협의, ⑤ 동급지이하(라→다이하)&가산점교 불가' },
  { target: '유치원·유치원특수(정기·청간)', intraSchool: '15개원', intraZone: '미기재', interSchool: '15개원', interZone: '미기재', note: '한글파일 서식8-6 작성, 특례는 제20조 ①·③·④·⑥항' },
  { target: '특별전보(제67조)', intraSchool: '미기재', intraZone: '미기재', interSchool: '-', interZone: '-', note: '인사위원회 심의 후 배치' },
];
