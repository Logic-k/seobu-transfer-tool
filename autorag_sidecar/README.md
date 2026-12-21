# AutoRAG 원문 검색 사이드카 (`autorag_sidecar`)

공식 전보 PDF 3종(122쪽) 및 `docs/` 폴더에 추가로 넣은 공문·지침 PDF/텍스트를 **쪽(Page) 단위 원문**으로 색인하고, 앱의 `2. 교원·교장 문의 근거응대`와 TypeSafe JEV 리랭킹에 실시간 제공하는 로컬/HomeDroid LAN 서버입니다.

## 실행 방법

1. **내 PC 로컬 실행 (기본)**
   ```powershell
   python server.py --host 127.0.0.1 --port 8765
   ```
   또는 `start_autorag_server.bat` 더블클릭.

2. **HomeDroid / 사설망 홈서버 실행**
   ```powershell
   python server.py --lan --port 8765
   ```
   이후 앱의 `[AutoRAG 원문 서버]` 설정에서 `http://홈서버IP:8765` 또는 `http://homedroid.local:8765`를 입력하고 `[연결 테스트]`를 누르세요.

## 추가 문서 넣기

- `autorag_sidecar/docs/` 폴더에 `.pdf`, `.txt`, `.md` 파일을 넣은 뒤 앱에서 `[문서 재색인]`을 누르면 즉시 검색 대상에 포함됩니다.
- `pip install AutoRAG` 후 `autorag_config.yaml` 기준으로 `trial_dir/` 평가·최적화를 생성하면 서버가 자동으로 `autorag.deploy.Runner` 모드로 승격됩니다.
