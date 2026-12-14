<#
.SYNOPSIS
    부산광역시교육청 초·중등인사 자료실(mi=31203&bbsId=2596) 공개 자료 일괄 다운로드 스크립트
.DESCRIPTION
    2027학년도 유·초등교원 전보 및 인사관리 관련 공식 PDF, 엑셀, 한글 파일을 docs/official/ 폴더에 내려받습니다.
#>

$ErrorActionPreference = "Stop"

$TargetDir = Join-Path $PSScriptRoot "..\docs\official"
if (-not (Test-Path $TargetDir)) {
    New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
}

$Files = @(
    @{
        Name = "01_2027학년도_유초등교원_전보관련서류작성요령.pdf"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1184968/doc_5087vf9cb=d8ve0=44v46=abv63=18fev644fved5b_v2243.pdf"
    },
    @{
        Name = "02_2027학년도_유초등교원_교육전문직원_인사관리기준.pdf"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1182882/doc_7d5ev594c=0evab=4av99=b6vc7=c58fv566cvc319_v7515.pdf"
    },
    @{
        Name = "03_2027학년도_유초등교원_인사관리세부기준.pdf"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1182882/doc_1252v9911=d2v79=40v32=84v7c=ddfav6a33v3a53_v3024.pdf"
    },
    @{
        Name = "04_2027학년도_초빙교사_임용업무_처리요령.pdf"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1182919/doc_5086v2f7a=8fv91=44ve6=bav7e=71c9v8f96v835f_v7703.pdf"
    },
    @{
        Name = "05_2026학년도_승진규정_사무처리요령_유초등.pdf"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1184188/doc_d5bcv2779=0ev16=49vfd=9avff=2facvbcbav0a5f_v6178.pdf"
    },
    @{
        Name = "06_2026학년도_승진규정_사무처리요령_도움자료.pdf"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1184188/doc_f041v906d=06vd6=48v54=92va1=99d0v3043vafef_v7278.pdf"
    },
    @{
        Name = "07_2027_03_31자_승진자격평정_엑셀자료.xlsm"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1184188/etc_98e3v2854=82v90=4bv36=97v4d=69f9v92c4v59ce_v1262.xlsm"
    },
    @{
        Name = "08_2027_3_1자_시도간_인사교류_희망자현황_유초등.xlsx"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1183529/doc_388avff1e=9bv3b=4bva6=8eve4=43e5ve748v78f7_v82.xlsx"
    },
    @{
        Name = "09_2027학년도_전문상담순회교사_전보_별도지침.pdf"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1186279/doc_0acfv1ebb=7fv18=41v2b=bbv66=ff7evf7b3v1e48_v4167.pdf"
    },
    @{
        Name = "10_2026년_계약제교원_운영지침_개정최종.hwpx"
        Url  = "https://www.pen.go.kr/upload/dep10/na/bbs_2596/ntt_1165827/doc_7127v8d43=dav30=41v85=b5v94=6303vd343va652_v2971.hwpx"
    }
)

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " 부산광역시교육청 초·중등인사 자료실 공개자료 일괄 다운로드" -ForegroundColor Cyan
Write-Host " 저장 경로: $TargetDir" -ForegroundColor Gray
Write-Host "==========================================================" -ForegroundColor Cyan

$SuccessCount = 0
foreach ($item in $Files) {
    $Dest = Join-Path $TargetDir $item.Name
    Write-Host ("다운로드 중: " + $item.Name + " ... ") -NoNewline
    try {
        Invoke-WebRequest -Uri $item.Url -OutFile $Dest -UseBasicParsing -TimeoutSec 30
        $SizeKB = [Math]::Round((Get-Item $Dest).Length / 1KB, 1)
        Write-Host ("완료 ($SizeKB KB)") -ForegroundColor Green
        $SuccessCount++
    } catch {
        Write-Host ("실패: " + $_.Exception.Message) -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "총 $SuccessCount / $($Files.Count) 건 다운로드 완료." -ForegroundColor Yellow
