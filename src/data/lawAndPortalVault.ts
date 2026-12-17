import {
  LawStatuteItem,
  LiveBoardNotice,
  OfficialBoardMeta,
} from '../types/transfer';

export const OFFICIAL_LAWS_AND_RULES: LawStatuteItem[] = [
  {
    id: 'law-edu-public-act',
    category: '국가법령',
    title: '교육공무원법',
    shortRef: '법률 · 교원 인사의 최상위 모법',
    summary:
      '국·공립학교 교원 및 교육전문직원의 자격·임용·보수·연수·신분보장·징계 및 휴직·복직의 기본 원칙을 규정하는 최상위 법률입니다.',
    keyProvisions: [
      '제10조·제10조의3·제10조의4: 임용의 원칙 및 결격사유(성범죄·아동학대 등 채용·임용 검증 근거)',
      '제18조~제21조: 전직·전보·파견·겸임의 법적 근거',
      '제32조: 기간제교원의 임용 근거(휴직·파견 등 결원 보충 및 특정 교과 담당)',
      '제44조~제45조: 휴직(질병·육아·유학·연수·동반 등) 및 휴직기간·복직 보장',
    ],
    officialUrl: 'https://www.law.go.kr/법령/교육공무원법',
    relatedRoles: ['초등', '유치원', '특수', '비교과', '기간제'],
  },
  {
    id: 'law-edu-appointment-decree',
    category: '국가법령',
    title: '교육공무원임용령',
    shortRef: '대통령령 · 전보·임용절차 위임 기준',
    summary:
      '교육공무원법의 위임을 받아 신규임용·전보·전보의 제한(유예)·초빙교원·교원인사위원회 및 임용권 위임에 관한 구체적 절차를 정합니다.',
    keyProvisions: [
      '제3조·제11조: 임용권의 위임(교육감 → 교육장 관내 전보권 위임 근거)',
      '제12조의7: 초빙교원의 임용 절차 및 요건',
      '제13조의2~제13조의3: 전보의 시기 및 전보 제한기간·전보유예 원칙',
      '제16조: 공·사립 간 및 시·도 간 교류 근거',
    ],
    officialUrl: 'https://www.law.go.kr/법령/교육공무원임용령',
    relatedRoles: ['전체 교원', '신규', '초빙'],
  },
  {
    id: 'law-edu-hr-rule',
    category: '국가법령',
    title: '교육공무원 인사관리규정',
    shortRef: '교육부 훈령 · 전보·교원인사자문위 기준',
    summary:
      '시·도교육청 인사관리기준 작성의 기준점이 되는 교육부 훈령으로, 전보원칙·신규배치·교원인사자문위원회 구성·원로교사 우대 등을 규정합니다.',
    keyProvisions: [
      '제19조~제22조: 정기전보 원칙, 전보유예 및 동일교 장기근속 제한',
      '제25조: 각 학교 교원인사자문위원회 구성 및 심의(전보특례·유예·초빙 자문 근거)',
      '제28조: 시·도 간 인사교류 기준',
    ],
    officialUrl: 'https://www.law.go.kr/법령/교육공무원인사관리규정',
    relatedRoles: ['전체 교원'],
  },
  {
    id: 'law-edu-promotion-decree',
    category: '국가법령',
    title: '교육공무원 승진규정',
    shortRef: '대통령령 · 근평·다면평가·경력평정',
    summary:
      '전보 내신순위점(서식 1-2)의 원자료가 되는 근무성적평정·다면평가·경력평정·가산점 평정 기준을 정하는 대통령령입니다.',
    keyProvisions: [
      '제28조~제28조의4: 교사 근무성적평정 및 다면평가(매년 12.31. 기준 평정)',
      '제41조: 시·도 가산점 평정 기준(연구학교·보직·도서벽지 등)',
      '부칙 및 사무처리 요령: 전보순위명부 반영용 총괄표 산출 근거',
    ],
    officialUrl: 'https://www.law.go.kr/법령/교육공무원승진규정',
    relatedRoles: ['초등', '유치원', '특수', '교감'],
  },
  {
    id: 'law-elementary-act',
    category: '국가법령',
    title: '초·중등교육법',
    shortRef: '법률 · 학교 편제·교원 배치 기준',
    summary:
      '초등학교·특수학교의 설치, 학급 편성, 교원 배치(교장·교감·수석·교사·보건·영양·사서·전문상담) 및 학교운영에 관한 기본 법률입니다.',
    keyProvisions: [
      '제19조: 교직원의 구분(교장·교감·수석교사·교사 및 비교과 교원 법적 지위)',
      '제20조: 교장·교감·교사의 임무',
      '제21조: 교원의 자격 및 <별표 2> 교사 자격 기준',
    ],
    officialUrl: 'https://www.law.go.kr/법령/초·중등교육법',
    relatedRoles: ['초등', '특수', '비교과'],
  },
  {
    id: 'law-early-childhood-act',
    category: '국가법령',
    title: '유아교육법',
    shortRef: '법률 · 공·사립유치원 교원·설립 기준',
    summary:
      '단설·병설 공립유치원과 사립유치원의 교원 배치, 교육과정 및 유·초등 연계 인사 업무의 근거 법률입니다.',
    keyProvisions: [
      '제20조~제22조: 유치원 교원의 구분 및 자격 기준',
      '병설유치원·단설유치원 교원 정원 및 순환근무 근거',
    ],
    officialUrl: 'https://www.law.go.kr/법령/유아교육법',
    relatedRoles: ['유치원', '유치원특수'],
  },
  {
    id: 'law-public-service-leave',
    category: '국가법령',
    title: '국가공무원 복무규정 (교원휴가예규 연계)',
    shortRef: '대통령령 · 연가·병가·공가·특별휴가',
    summary:
      '국·공립 교원은 국가공무원 신분으로서 복무·근무시간·연가·병가·공가·특별휴가(출산·육아시간·모성보호) 및 영리업무 겸직금지 규정을 따릅니다.',
    keyProvisions: [
      '제15조~제20조: 연가·병가·공가·특별휴가(출산휴가 90일/다태아 120일, 육아시간 등)',
      '제25조~제26조: 영리업무 금지 및 겸직 허가 절차',
    ],
    officialUrl: 'https://www.law.go.kr/법령/국가공무원복무규정',
    relatedRoles: ['전체 교원'],
  },
  {
    id: 'law-teacher-status',
    category: '국가법령',
    title: '교원의 지위 향상 및 교육활동 보호를 위한 특별법',
    shortRef: '법률 · 교권보호·보통고충심사·교원소청',
    summary:
      '교원의 교육활동 보호(교권침해 피해교원 전보 조치 포함) 및 인사 고충을 심사하는 교육공무원 보통고충심사청구 제도의 근거 법률입니다.',
    keyProvisions: [
      '제7조~제10조: 교원소청심사 및 교육활동 침해 피해 교원 보호조치(특별전보·공무상병가 등 연계)',
      '교육공무원 보통고충심사제도: 전보·인사처분 관련 고충 청구 안내',
    ],
    officialUrl: 'https://www.law.go.kr/법령/교원의지위향상및교육활동보호를위한특별법',
    relatedRoles: ['전체 교원', '특별전보'],
  },
  {
    id: 'law-pay-decree',
    category: '국가법령',
    title: '공무원보수규정 (호봉·교직수당)',
    shortRef: '대통령령 · 초임호봉 획정·경력합산',
    summary:
      '신규임용 및 계약제교원 채용 시 초임호봉 획정(별표 11·22 교육공무원 호봉표), 정기승급 및 휴직 후 호봉 재획정의 기준입니다.',
    keyProvisions: [
      '제8조~제14조: 초임호봉 획정, 경력 환산, 승급 제한·승급기간 특례',
      '별표 11: 유치원·초등·중등 교원 봉급표',
    ],
    officialUrl: 'https://www.law.go.kr/법령/공무원보수규정',
    relatedRoles: ['신규', '기간제', '복직자'],
  },
  {
    id: 'law-busan-org-ordinance',
    category: '부산자치법규',
    title: '부산광역시교육청 행정기구 설치 조례 (및 시행규칙)',
    shortRef: '부산교육청 자치법규 · 교육지원청 관할·업무분장',
    summary:
      '부산광역시교육청 본청(교원인사과)과 5개 교육지원청(서부·남부·북부·동래·해운대)의 관할 구역 및 유초등교육지원과 사무 분장의 근거 자치법규입니다.',
    keyProvisions: [
      '서부교육지원청 관할 구역: 중구·서구·동구·영도구·사하구(일부 학교군 포함 세부 현황 확인)',
      '유초등교육지원과: 관내 유·초·특수 교원 인사·장학·학교운영 업무 분장',
    ],
    officialUrl:
      'https://www.law.go.kr/ordinSc.do?menuId=3&query=%EB%B6%80%EC%82%B0%EA%B4%91%EC%97%AD%EC%8B%9C%EA%B5%90%EC%9C%A1%EC%B2%AD%20%ED%96%89%EC%A0%95%EA%B8%B0%EA%B5%AC',
    relatedRoles: ['지원청 행정', '전체'],
  },
  {
    id: 'law-busan-local-ordin',
    category: '부산자치법규',
    title: '부산광역시교육청 자치법규 통합검색 (인사·정원·통학구역)',
    shortRef: '국가법령정보센터 · 부산교육청 조례·교육규칙 전체',
    summary:
      '부산광역시교육감 소속 공무원 정원 조례, 학교 통학구역 및 학교설립·폐교(모동초 폐교 등) 관련 부산시교육청 조례·교육규칙을 통합 조회합니다.',
    keyProvisions: [
      '학교 통·폐합·신설에 따른 교원 전보특례·신설교 가산점 연계 확인',
      '교육지원청 인사위원회·지방공무원 인사규칙·교육공무직 관련 규정 함께 조회 가능',
    ],
    officialUrl:
      'https://www.law.go.kr/ordinSc.do?menuId=3&query=%EB%B6%80%EC%82%B0%EA%B4%91%EC%97%AD%EC%8B%9C%EA%B5%90%EC%9C%A1%EC%B2%AD',
    relatedRoles: ['지원청 행정', '전체'],
  },
  {
    id: 'law-busan-2027-criteria',
    category: '교육청기준',
    title: '2027학년도 부산 유·초등교원 인사관리(세부)기준',
    shortRef: '부산교육청 · 5개 지원청 공통 기준 (nttSn=1182882)',
    summary:
      '2027.3.1.자 부산광역시 유·초등·특수·비교과 교원의 관내전보·청간전보·유예·특례·급지표(<별표 1~9>)를 규정한 핵심 지침입니다.',
    keyProvisions: [
      '가·나 4년 / 다·라 3년 전보 연한 및 50% 전보 제한, 2022.3.1. 이후 육아휴직 6개월 합산',
      '2027 신설: 통학차량 담당(21호, 보직중복금지)·통합학교 담당(22호) 가산점, 방과후(8호) 27.2.28.한 일몰',
      '2027 급지상향: 부민·온샘(나→가), 부암·구포(다→나) / 하향: 덕양(가→나), 성남(나→다)',
    ],
    officialUrl:
      'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1182882',
    relatedRoles: ['초등', '유치원', '특수', '비교과'],
  },
  {
    id: 'law-busan-contract-2026',
    category: '교육청기준',
    title: '부산시교육청 계약제교원 운영 지침 & 초빙·승진·상담 지침',
    shortRef: '부산교육청 교원인사과 자료실 공개 지침',
    summary:
      '기간제교사·강사 임용, 초빙교사 임용, 승진규정 사무처리 요령, 전문상담(순회)교사 별도 지침 등 전보 외 초등 인사 실무 지침 모음입니다.',
    keyProvisions: [
      '계약제교원 운영 지침(nttSn=1165827): 결격·성범죄 조회, 호봉획정, 한시적 기간제 배치 기준',
      '초빙교사 임용업무 처리요령(nttSn=1182919): 학교별 추천·심의·임용 절차',
      '유초등 승진규정 사무처리 요령(nttSn=1184188) & 전문상담교사 전보 지침(nttSn=1186279)',
    ],
    officialUrl:
      'https://www.pen.go.kr/dep10/na/ntt/selectNttList.do?mi=31203&bbsId=2596',
    relatedRoles: ['초빙', '기간제', '전문상담', '승진'],
  },
  {
    id: 'law-busan-hr-manual-2025',
    category: '교육청기준',
    title: '부산광역시교육청 교육공무원 인사실무 매뉴얼',
    shortRef: '부산교육청 교원인사과 (nttSn=1173519 · 2026.06.19.)',
    summary:
      '신규임용·전보·휴직·복직·파견·징계·호봉·연가·명예퇴직 등 교원 인사행정 전반의 처리 절차와 구비서류를 정리한 본청 공식 실무 매뉴얼입니다.',
    keyProvisions: [
      '휴직(육아·질병·유학·동반) 및 복직 요건과 제출서류·NEIS 처리 절차',
      '신규임용 결격사유·마약류 검사·성범죄 조회 및 호봉 획정 실무',
      '인사발령 통지·인사기록 정비 및 명예퇴직·의원면직 처리 기준',
    ],
    officialUrl:
      'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1173519',
    relatedRoles: ['신규', '전체 교원', '실무사', '행정실'],
  },
  {
    id: 'law-busan-promo-bonus-2026',
    category: '교육청기준',
    title: '2026 부산광역시교육청 교육공무원 승진가산점 평정 규정',
    shortRef: '부산교육청 교원인사과 (nttSn=1178930 · 2026.08.28.)',
    summary:
      '연구학교·보직교사·도서벽지 등 승진가산점 평정 기준을 정한 시교육청 규정으로, 전보가산점(예: 연구학교 승진가산점 미부여 조건)과 구분 확인이 필수입니다.',
    keyProvisions: [
      '전보가산점 제9조제2항제2호12) 연구학교 가산점은 승진가산점을 부여받지 않은 경우에만 인정',
      '학교급·부서별 승진가산점 인정 항목 및 상한점 구분 확인',
    ],
    officialUrl:
      'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1178930',
    relatedRoles: ['승진', '초등', '유치원', '특수'],
  },
  {
    id: 'law-grievance-decree',
    category: '국가법령',
    title: '공무원고충처리규정 (교육공무원 보통고충심사제도)',
    shortRef: '대통령령 · 인사·전보 고충 심사 청구 절차 (nttSn=1144197)',
    summary:
      '교원이 전보·근무여건 등 인사·신상 관련 불이익이나 고충 해소를 위해 보통고충심사위원회에 심사를 청구할 수 있는 법령 및 청구서식 근거입니다.',
    keyProvisions: [
      '임용권자 또는 상급기관(교육지원청/시교육청 보통고충심사위원회) 고충심사 청구 절차',
      '부산시교육청 보통고충심사청구서 서식 및 운영 안내 자료 공개',
    ],
    officialUrl: 'https://www.law.go.kr/법령/공무원고충처리규정',
    relatedRoles: ['전체 교원', '특별전보', '고충심사'],
  },
];

export const OFFICIAL_BOARDS: OfficialBoardMeta[] = [
  {
    id: 'seobu_elem_hr',
    org: '서부교육지원청',
    name: '서부 유초등인사자료실',
    desc: '2027 초등·유치원 전보 기초자료(엑셀), 사립유치원 인사연수 자료 탑재 게시판',
    listUrl:
      'https://home.pen.go.kr/seobu/na/ntt/selectNttList.do?mi=9883&bbsId=3653',
    detailBaseUrl:
      'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9883&bbsId=3653&nttSn=',
  },
  {
    id: 'seobu_notice',
    org: '서부교육지원청',
    name: '서부청 전체 공지사항',
    desc: '초등교사 전보특례 요건 공고, 초빙교사 초빙요건 공고 등 주요 공고 게시판',
    listUrl:
      'https://home.pen.go.kr/seobu/na/ntt/selectNttList.do?mi=9479&bbsId=3602',
    detailBaseUrl:
      'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9479&bbsId=3602&nttSn=',
  },
  {
    id: 'seobu_elem_edu',
    org: '서부교육지원청',
    name: '서부 유초등교육자료실',
    desc: '퇴직교원 정부포상 사전공개, 특수교육 배치계획, 교육과정·기초학력 지침',
    listUrl:
      'https://home.pen.go.kr/seobu/na/ntt/selectNttList.do?mi=9884&bbsId=3654',
    detailBaseUrl:
      'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9884&bbsId=3654&nttSn=',
  },
  {
    id: 'seobu_recruit',
    org: '서부교육지원청',
    name: '서부 학교인력채용공고',
    desc: '서부 관내 학교 기간제교원·강사·교육공무직 채용 공고 확인',
    listUrl:
      'https://home.pen.go.kr/seobu/na/ntt/selectNttList.do?mi=15979&bbsId=4754',
    detailBaseUrl:
      'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=15979&bbsId=4754&nttSn=',
  },
  {
    id: 'pen_dep10_hr',
    org: '부산광역시교육청',
    name: '부산 교원인사과 초·중등인사 자료실',
    desc: '인사관리(세부)기준, 전보서류작성요령, 초빙·승진·시도간교류·계약제교원 공식 자료실',
    listUrl:
      'https://www.pen.go.kr/dep10/na/ntt/selectNttList.do?mi=31203&bbsId=2596',
    detailBaseUrl:
      'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=',
  },
  {
    id: 'pen_dep10_edu',
    org: '부산광역시교육청',
    name: '부산 교원인사과 교원교육안내',
    desc: '시교육청 교원인사과 신규임용·연수·인사제도 안내 게시판',
    listUrl:
      'https://www.pen.go.kr/dep10/na/ntt/selectNttList.do?mi=31202&bbsId=2588',
    detailBaseUrl:
      'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31202&bbsId=2588&nttSn=',
  },
  {
    id: 'pen_recruit_temp',
    org: '부산광역시교육청',
    name: '부산시교육청 학교·기관 채용정보 (기간제·강사 등)',
    desc: '부산 전역 학교 기간제교사·방과후강사·교육공무직원·실무사 공개 채용 공고 게시판',
    listUrl:
      'https://www.pen.go.kr/main/na/ntt/selectNttList.do?mi=30367&bbsId=2364',
    detailBaseUrl:
      'https://www.pen.go.kr/main/na/ntt/selectNttInfo.do?mi=30367&bbsId=2364&nttSn=',
  },
];

export const SEOBU_AND_PEN_QUICK_LINKS = [
  {
    id: 'ql-seobu-dept',
    org: '서부교육지원청',
    name: '유초등교육지원과 업무분장·전화번호',
    url: 'https://home.pen.go.kr/seobu/jo/jobshare/selectJobShareView.do?deptCode=100&mi=9882',
    desc: '유초등인사·장학·학사 담당자별 내선번호 및 담당업무 즉시 확인',
  },
  {
    id: 'ql-seobu-schools',
    org: '서부교육지원청',
    name: '서부 관내 유·초·중학교 현황 안내',
    url: 'https://home.pen.go.kr/seobu/ad/ss/view/schulSttus/selectSchulSttusList.do?srchSchulType=10&mi=9968',
    desc: '관내 초등학교·유치원 주소·연락처·현황 공식 페이지',
  },
  {
    id: 'ql-bsss',
    org: '부산광역시교육청',
    name: '부산 학교지원서비스 (BSSS)',
    url: 'https://bsss.pen.go.kr',
    desc: '교원인사·복무·계약제교원·휴복직 FAQ 및 업무도움자료 통합 검색',
  },
  {
    id: 'ql-edurecruit',
    org: '교육부·부산교육청',
    name: '온라인 교직원 채용 시스템 (Edurecruit)',
    url: 'https://edurecruit.go.kr',
    desc: '유·초·특수 신규 임용시험 및 기간제·계약제교원 인력풀 공고',
  },
  {
    id: 'ql-neis',
    org: '부산광역시교육청',
    name: '부산 4세대 나이스 (NEIS)',
    url: 'https://pen.neis.go.kr',
    desc: '초등전보내신서 관리, 마감, 제출 및 대사작업 시스템',
  },
  {
    id: 'ql-law-busan',
    org: '법제처',
    name: '국가법령정보센터 부산교육청 자치법규',
    url: 'https://www.law.go.kr/ordinSc.do?menuId=3&query=%EB%B6%80%EC%82%B0%EA%B4%91%EC%97%AD%EC%8B%9C%EA%B5%90%EC%9C%A1%EC%B2%AD',
    desc: '부산광역시교육청 조례·교육규칙 원문 통합 검색',
  },
];

export const STATIC_PORTAL_SNAPSHOT: Record<string, LiveBoardNotice[]> = {
  seobu_elem_hr: [
    {
      boardId: 'seobu_elem_hr',
      nttSn: '1048368',
      title: '2027.3.1.자 초등교사 전보관련 기초 자료(12.15. 17:30 기준)',
      date: '2026.12.09',
      url: 'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9883&bbsId=3653&nttSn=1048368',
      isNotice: true,
    },
    {
      boardId: 'seobu_elem_hr',
      nttSn: '1048076',
      title: '2027.3.1.자 유치원교사 전보 기초 자료(2027.12.7.자)',
      date: '2026.12.07',
      url: 'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9883&bbsId=3653&nttSn=1048076',
      isNotice: false,
    },
    {
      boardId: 'seobu_elem_hr',
      nttSn: '1047129',
      title: '2026학년도 사립유치원 교원 인사사무처리요령 전달연수 자료',
      date: '2026.11.28',
      url: 'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9883&bbsId=3653&nttSn=1047129',
      isNotice: false,
    },
    {
      boardId: 'seobu_elem_hr',
      nttSn: '964627',
      title: '2026.3.1.자 유치원교사(특수) 전보기초자료(1.27.)',
      date: '2026.01.27',
      url: 'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9883&bbsId=3653&nttSn=964627',
      isNotice: false,
    },
  ],
  seobu_notice: [
    {
      boardId: 'seobu_notice',
      nttSn: '1046789',
      title: '2027.3.1.자 초등교사 전보특례 요건 공고',
      date: '2026.11.25',
      url: 'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9479&bbsId=3602&nttSn=1046789',
      isNotice: true,
    },
    {
      boardId: 'seobu_notice',
      nttSn: '1046378',
      title: '2027.3.1.자 초빙교사 초빙요건 공고',
      date: '2026.11.20',
      url: 'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9479&bbsId=3602&nttSn=1046378',
      isNotice: true,
    },
  ],
  seobu_elem_edu: [
    {
      boardId: 'seobu_elem_edu',
      nttSn: '1044418',
      title: '2027년 2월말 퇴직교원 정부포상 추천 대상자 사전 공개',
      date: '2026.10.29',
      url: 'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9884&bbsId=3654&nttSn=1044418',
      isNotice: false,
    },
    {
      boardId: 'seobu_elem_edu',
      nttSn: '1009174',
      title: '2027학년도 특수교육대상학생 유·초·중·고등(특수)학교 입학 선정배치 계획(서부교육지원청)',
      date: '2026.07.24',
      url: 'https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9884&bbsId=3654&nttSn=1009174',
      isNotice: false,
    },
  ],
  seobu_recruit: [
    {
      boardId: 'seobu_recruit',
      nttSn: '0',
      title: '서부교육지원청 관내 학교 기간제교원·강사 채용공고 바로가기',
      date: '2026.12',
      url: 'https://home.pen.go.kr/seobu/na/ntt/selectNttList.do?mi=15979&bbsId=4754',
      isNotice: false,
    },
  ],
  pen_dep10_hr: [
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1186279',
      title: '2027학년도 중등교원·교육전문직원 인사관리기준(부칙)에 의한 별도 지침(전문상담(순회)교사의 전보)',
      date: '2026.12.11',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1186279',
      isNotice: false,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1184968',
      title: '2027학년도 유·초등교원 전보관련서류작성요령',
      date: '2026.11.29',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1184968',
      isNotice: false,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1184188',
      title: '2026학년도 유초등 교육공무원 승진규정에 따른 사무처리 요령 책자 및 승진(자격) 평정 엑셀 프로그램',
      date: '2026.11.17',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1184188',
      isNotice: false,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1183529',
      title: '2027.3.1.자 시도간 인사교류 희망자 현황(유초등, 중등)',
      date: '2026.11.09',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1183529',
      isNotice: true,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1182919',
      title: '2027학년도 초빙교사 임용업무 처리요령',
      date: '2026.10.30',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1182919',
      isNotice: false,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1182882',
      title: '2027학년도 유·초등교원, 교육전문직원 인사관리(세부)기준',
      date: '2026.10.30',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1182882',
      isNotice: false,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1165827',
      title: '2026년 계약제교원 운영 지침',
      date: '2026.03.12',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1165827',
      isNotice: true,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1144197',
      title: '교육공무원 보통고충심사청구제도 안내',
      date: '2025.07.14',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1144197',
      isNotice: true,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1178930',
      title: '2026 부산광역시교육청 교육공무원 승진가산점 평정 규정',
      date: '2026.08.28',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1178930',
      isNotice: false,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1174367',
      title: '교원자격 무시험검정 신청 방법 안내',
      date: '2026.06.30',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1174367',
      isNotice: false,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1173519',
      title: '2025 교육공무원 인사실무매뉴얼',
      date: '2026.06.19',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1173519',
      isNotice: false,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1168996',
      title: '2026학년도 교육활동보호 계획',
      date: '2026.04.20',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1168996',
      isNotice: false,
    },
    {
      boardId: 'pen_dep10_hr',
      nttSn: '1160774',
      title: '2026학년도 유초등 신규임용교사 임지 희망 조사서(보건 초등, 영양)',
      date: '2026.02.04',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=1160774',
      isNotice: false,
    },
  ],
  pen_dep10_edu: [
    {
      boardId: 'pen_dep10_edu',
      nttSn: '0',
      title: '부산광역시교육청 교원인사과 교원교육안내 게시판 바로가기',
      date: '2026.12',
      url: 'https://www.pen.go.kr/dep10/na/ntt/selectNttList.do?mi=31202&bbsId=2588',
      isNotice: false,
    },
  ],
  pen_recruit_temp: [
    {
      boardId: 'pen_recruit_temp',
      nttSn: '1186789',
      title: '2027학년도 상당중학교 자유학기제 주제선택 프로그램 개인위탁 운영자 채용 공고',
      date: '2026.12.17',
      url: 'https://www.pen.go.kr/main/na/ntt/selectNttInfo.do?mi=30367&bbsId=2364&nttSn=1186789',
      isNotice: false,
    },
    {
      boardId: 'pen_recruit_temp',
      nttSn: '1186781',
      title: '2026학년도 부산혜성학교 기간제 교육공무직원(돌봄전담사) 채용 공고(31차)',
      date: '2026.12.17',
      url: 'https://www.pen.go.kr/main/na/ntt/selectNttInfo.do?mi=30367&bbsId=2364&nttSn=1186781',
      isNotice: false,
    },
    {
      boardId: 'pen_recruit_temp',
      nttSn: '1186770',
      title: '2027학년도 금성고등학교 기간제교사 채용 2차 공고(일반사회, 화학)',
      date: '2026.12.17',
      url: 'https://www.pen.go.kr/main/na/ntt/selectNttInfo.do?mi=30367&bbsId=2364&nttSn=1186770',
      isNotice: false,
    },
  ],
};
