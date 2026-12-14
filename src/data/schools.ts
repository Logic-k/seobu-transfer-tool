import { EducationOffice, GradeLevel, KindergartenRecord, SchoolRecord } from '../types/transfer';

interface ZoneSpec {
  office: EducationOffice;
  zone: number;
  ga: string[];
  na: string[];
  da: string[];
  ra: string[];
}

const ADJUSTED_2027: Record<string, string> = {
  부민: '나→가 (상향)',
  온샘: '나→가 (상향)',
  부암: '다→나 (상향)',
  구포: '다→나 (상향)',
  덕양: '가→나 (하향)',
  성남: '나→다 (하향)',
};

const NOTICE_2028: Record<string, string> = {
  옥천: '가→나 (2028 하향예고)',
  오륙도: '가→나 (2028 하향예고)',
  연천: '가→나 (2028 하향예고)',
  대남: '나→다 (2028 하향예고)',
  남산: '나→다 (2028 하향예고)',
  청룡: '나→다 (2028 하향예고)',
  토현: '나→다 (2028 하향예고)',
  감천: '다→라 (2028 하향예고)',
  신촌: '다→라 (2028 하향예고)',
};

const ZONE_SPECS: ZoneSpec[] = [
  // 서부교육지원청 (51교, 4구역)
  {
    office: '서부',
    zone: 1,
    ga: ['대신', '토성', '부민'],
    na: ['광일', '봉래', '동신', '송도'],
    da: ['화랑', '구덕', '남부민', '보수', '아미'],
    ra: ['천마'],
  },
  {
    office: '서부',
    zone: 2,
    ga: ['하남', '신남', '사하', '낙동', '을숙도', '옥천'],
    na: ['괴정', '승학', '하단'],
    da: ['사동', '당리', '신평', '사남'],
    ra: [],
  },
  {
    office: '서부',
    zone: 3,
    ga: ['몰운대', '다대'],
    na: ['중현', '다선', '장림', '효림', '보림', '구평'],
    da: ['다송', '감천', '응봉', '신촌', '서천'],
    ra: [],
  },
  {
    office: '서부',
    zone: 4, // 영도구
    ga: [],
    na: ['중리', '대평', '남항', '영도'],
    da: ['대교', '청동', '청학', '봉학', '동삼', '상리'],
    ra: ['절영', '태종대'],
  },

  // 남부교육지원청 (56교, 5구역)
  {
    office: '남부',
    zone: 1,
    ga: ['대천', '분포', '오륙도', '용문'],
    na: [],
    da: ['용호', '용산', '동천', '동항', '석포', '우암', '운산'],
    ra: ['백운', '용당'],
  },
  {
    office: '남부',
    zone: 2,
    ga: ['대연', '용소', '연포'],
    na: ['대남', '문현', '성동', '성북'],
    da: ['성서', '성전', '전포'],
    ra: ['성천', '신연'],
  },
  {
    office: '남부',
    zone: 3,
    ga: [],
    na: [],
    da: ['성남', '수정', '동일중앙', '부산진', '부전', '수성'],
    ra: ['초량', '범일', '선암'],
  },
  {
    office: '남부',
    zone: 4,
    ga: ['양정', '연지'],
    na: ['양성', '동원', '동평', '초읍', '부암'],
    da: ['동양', '당감', '성지', '양동'],
    ra: ['연학'],
  },
  {
    office: '남부',
    zone: 5,
    ga: ['가야', '개림'],
    na: ['가평', '개원'],
    da: ['당평', '개포', '개화', '개금', '주례'],
    ra: ['가남'],
  },

  // 북부교육지원청 (67교, 5구역)
  {
    office: '북부',
    zone: 1,
    ga: [],
    na: ['동궁', '창진', '동주', '엄궁', '주감', '학진', '주양'],
    da: ['구학', '감전'],
    ra: ['서감', '학장', '주학'],
  },
  {
    office: '북부',
    zone: 2,
    ga: [],
    na: ['구남', '모덕', '덕상', '구포'],
    da: ['덕포', '포천', '신천', '사상', '모산', '모라', '덕천', '양덕'],
    ra: ['삼덕'],
  },
  {
    office: '북부',
    zone: 3,
    ga: ['명진', '학사', '명덕', '백산', '용수', '백양', '와석', '화정', '금명', '화잠'],
    na: ['덕양', '신덕', '만덕', '덕성', '신금', '화명', '대천리', '금곡'],
    da: ['상학', '금창', '양천'],
    ra: [],
  },
  {
    office: '북부',
    zone: 4,
    ga: [],
    na: [],
    da: ['대저', '덕두', '대사', '대상'],
    ra: ['배영', '가락'],
  },
  {
    office: '북부',
    zone: 5,
    ga: [],
    na: ['오션', '명일', '명지', '신명', '남명', '명호', '명문', '명원', '대저중앙', '강서'],
    da: ['신호', '송정'],
    ra: ['녹산', '천가', '녹명'],
  },

  // 동래교육지원청 (56교, 5구역)
  {
    office: '동래',
    zone: 1,
    ga: ['금빛', '두실', '금양'],
    na: ['구서', '금정', '장서', '장전', '남산', '청룡'],
    da: ['금샘'],
    ra: ['공덕', '금성'],
  },
  {
    office: '동래',
    zone: 2,
    ga: ['명륜'],
    na: ['교동', '부곡', '동현'],
    da: ['서동', '현곡', '금사', '명장'],
    ra: ['동상', '서명'],
  },
  {
    office: '동래',
    zone: 3,
    ga: ['남문', '예원', '창신', '온샘'],
    na: ['내산', '온천', '금강', '사직', '거학', '달북', '여고'],
    da: ['미남'],
    ra: [],
  },
  {
    office: '동래',
    zone: 4,
    ga: ['안남', '안민'],
    na: ['안진', '낙민'],
    da: ['수안', '안락', '명동', '충렬', '명서', '내성'],
    ra: [],
  },
  {
    office: '동래',
    zone: 5,
    ga: ['연서', '연천'],
    na: ['연산', '거제', '토현', '연제'],
    da: ['연신', '연동', '과정', '연일'],
    ra: ['동명', '연미'],
  },

  // 해운대교육지원청 (64교, 5구역)
  {
    office: '해운대',
    zone: 1,
    ga: [],
    na: ['광남', '남천', '수영', '민락', '광안', '수미', '망미', '배산'],
    da: ['민안', '호암'],
    ra: [],
  },
  {
    office: '해운대',
    zone: 2,
    ga: [],
    na: ['센텀', '송수', '장산', '인지', '무정', '반안', '신재'],
    da: ['재송', '삼어', '송운', '반산', '반석'],
    ra: ['운송', ' 반여'.trim(), '운봉', '반송'],
  },
  {
    office: '해운대',
    zone: 3,
    ga: ['강동', '해림', '좌동', '좌산', '상당', '부흥', '신도', '양운', '해강', '신곡'],
    na: ['해원', '해송', '동백', '해운대'],
    da: ['해동', '송정'],
    ra: [],
  },
  {
    office: '해운대',
    zone: 4,
    ga: [],
    na: [],
    da: ['가동', '방곡', '정원', '모전', '달산', '신정', '정관'],
    ra: ['좌천', '월평', '칠암', '장안', '월내'],
  },
  {
    office: '해운대',
    zone: 5,
    ga: [],
    na: ['교리', '기장', '대청'],
    da: ['일광', '내리', '해빛'],
    ra: ['신진', '철마', '용암', '죽성'],
  },
];

function buildSchools(): SchoolRecord[] {
  const result: SchoolRecord[] = [];
  for (const spec of ZONE_SPECS) {
    const pairs: [GradeLevel, string[]][] = [
      ['가', spec.ga],
      ['나', spec.na],
      ['다', spec.da],
      ['라', spec.ra],
    ];
    for (const [grade, names] of pairs) {
      for (const rawName of names) {
        const name = rawName.trim();
        const isYeongdo = spec.office === '서부' && spec.zone === 4;
        let note: string | undefined;
        if (name === '가락') {
          note = '2027.9.1.자 (가칭)에코6초 신설대체이전 예정';
        } else if (isYeongdo) {
          note = '서부 영도구(관내전보시 연 0.5점 가산점 확인)';
        }
        result.push({
          id: `${spec.office}-${spec.zone}-${name}`,
          name: `${name}초`,
          office: spec.office,
          grade,
          zone: spec.zone,
          adjusted2027: ADJUSTED_2027[name],
          notice2028: NOTICE_2028[name],
          note,
          isYeongdo,
        });
      }
    }
  }
  return result;
}

export const ELEMENTARY_SCHOOLS: SchoolRecord[] = buildSchools();

export const CLOSED_SCHOOL_2027 = {
  name: '모동초',
  office: '북부' as EducationOffice,
  grade: '라' as GradeLevel,
  note: '2027.3.1.자 폐교학교(유치원 모동병설 포함)',
};

/**
 * <별표4> 서부교육지원청 유치원 인사 급지표 (22원)
 */
export const SEOBU_KINDERGARTENS: KindergartenRecord[] = [
  // 가급지 (1)
  { id: 'seobu-k-1', name: '동신초병설유치원', office: '서부', grade: '가', type: '병설', hasSpecialClass: true },
  // 나급지 (8)
  { id: 'seobu-k-2', name: '광일초병설유치원', office: '서부', grade: '나', type: '병설', hasSpecialClass: false },
  { id: 'seobu-k-3', name: '봉학초병설유치원', office: '서부', grade: '나', type: '병설', hasSpecialClass: false },
  { id: 'seobu-k-4', name: '사동초병설유치원', office: '서부', grade: '나', type: '병설', hasSpecialClass: true },
  { id: 'seobu-k-5', name: '옥천초병설유치원', office: '서부', grade: '나', type: '병설', hasSpecialClass: false, statusNote: '휴원' },
  { id: 'seobu-k-6', name: '장림초병설유치원', office: '서부', grade: '나', type: '병설', hasSpecialClass: true },
  { id: 'seobu-k-7', name: '중현초병설유치원', office: '서부', grade: '나', type: '병설', hasSpecialClass: false, statusNote: '휴원' },
  { id: 'seobu-k-8', name: '토성초병설유치원', office: '서부', grade: '나', type: '병설', hasSpecialClass: false },
  { id: 'seobu-k-9', name: '하남초병설유치원', office: '서부', grade: '나', type: '병설', hasSpecialClass: true },
  // 다급지 (10)
  { id: 'seobu-k-10', name: '감천초병설유치원', office: '서부', grade: '다', type: '병설', hasSpecialClass: false, statusNote: '휴원' },
  { id: 'seobu-k-11', name: '남부민초병설유치원', office: '서부', grade: '다', type: '병설', hasSpecialClass: true },
  { id: 'seobu-k-12', name: '다선초병설유치원', office: '서부', grade: '다', type: '병설', hasSpecialClass: false },
  { id: 'seobu-k-13', name: '다송초병설유치원', office: '서부', grade: '다', type: '병설', hasSpecialClass: true },
  { id: 'seobu-k-14', name: '당리초병설유치원', office: '서부', grade: '다', type: '병설', hasSpecialClass: false },
  { id: 'seobu-k-15', name: '몰운대초병설유치원', office: '서부', grade: '다', type: '병설', hasSpecialClass: true },
  { id: 'seobu-k-16', name: '봉래초병설유치원', office: '서부', grade: '다', type: '병설', hasSpecialClass: false },
  { id: 'seobu-k-17', name: '태종대초병설유치원', office: '서부', grade: '다', type: '병설', hasSpecialClass: false },
  { id: 'seobu-k-18', name: '하단초병설유치원', office: '서부', grade: '다', type: '병설', hasSpecialClass: false },
  { id: 'seobu-k-19', name: '영일유치원', office: '서부', grade: '다', type: '단설', hasSpecialClass: true },
  // 라급지 (3)
  { id: 'seobu-k-20', name: '아미초병설유치원', office: '서부', grade: '라', type: '병설', hasSpecialClass: false, statusNote: '휴원' },
  { id: 'seobu-k-21', name: '더푸르네유치원', office: '서부', grade: '라', type: '단설', hasSpecialClass: true },
  { id: 'seobu-k-22', name: '지산유치원', office: '서부', grade: '라', type: '단설', hasSpecialClass: true },
];

export const OFFICE_LABELS: Record<EducationOffice, string> = {
  서부: '부산광역시서부교육지원청',
  남부: '부산광역시남부교육지원청',
  북부: '부산광역시북부교육지원청',
  동래: '부산광역시동래교육지원청',
  해운대: '부산광역시해운대교육지원청',
};

export const OFFICE_ZONE_COUNT: Record<EducationOffice, number> = {
  서부: 4,
  남부: 5,
  북부: 5,
  동래: 5,
  해운대: 5,
};
