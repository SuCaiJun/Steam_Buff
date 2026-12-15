<#
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : GitHub 正式 Release 到 Gitee 的同步与 Beta 清理
 * @File          : sync-gitee-release.ps1
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
#>

param(
  [Parameter(Mandatory = $true)][string]$EventPath,
  [Parameter(Mandatory = $true)][string]$AssetDirectory,
  [string]$EventAction = ""
)

$ErrorActionPreference = "Stop"

. "$PSScriptRoot/release-assets.ps1"

function Invoke-GiteeApi($method, $uri, $body = $null, [switch]$AllowMissing) {
  $params = @{ Method = $method; Uri = $uri; Headers = $headers }
  if ($null -ne $body) {
    $params.Body = $body
    $params.ContentType = "application/x-www-form-urlencoded"
  }
  return Invoke-ReleaseApi $params -AllowMissing:$AllowMissing
}

function Find-GiteeRelease($tag) {
  $release = Invoke-GiteeApi "GET" "$api/releases/tags/$([uri]::EscapeDataString($tag))" -AllowMissing
  if ($null -ne $release) { Assert-ReleaseIdentity $release $tag }
  return $release
}

function Upload-GiteeReleaseAsset($releaseId, $asset) {
  $receipt = Invoke-ReleaseApi @{
    Method = "POST"
    Uri = "$api/releases/$releaseId/attach_files"
    Headers = $headers
    Form = @{ file = $asset }
  }
  Assert-ReleaseAsset $receipt $asset $asset.Name
  return $receipt
}

function Remove-GiteeReleaseAsset($releaseId, $assetId) {
  Invoke-GiteeApi "DELETE" "$api/releases/$releaseId/attach_files/$assetId"
}

function Remove-GiteeRelease($release) {
  if ($release) {
    Invoke-GiteeApi "DELETE" "$api/releases/$($release.id)"
    Write-Host "已清理 Gitee Release：$($release.tag_name)"
  }
}

$token = ([string]$env:GITEE_TOKEN).Trim()
if (-not $token) {
  throw "GITEE_TOKEN is not configured."
}

$headers = @{ Authorization = "Bearer $token" }
$api = "https://gitee.com/api/v5/repos/sys1em/Steam_Buff"
$event = Get-Content -LiteralPath $EventPath -Raw | ConvertFrom-Json
$githubRelease = $event.release
$tag = ([string]$githubRelease.tag_name).Trim()
if (-not $tag) { throw "GitHub Release tag is empty." }

$giteeRelease = Find-GiteeRelease $tag
$isBeta = $tag -eq "beta-release" -or [bool]$githubRelease.prerelease
if ($EventAction -eq "deleted" -or $isBeta) {
  Remove-GiteeRelease $giteeRelease
  return
}

$assets = @(Get-ReleasePackages $AssetDirectory ($tag -replace '^v', ''))
$payload = @{
  tag_name = $tag
  name = [string]$githubRelease.name
  body = [string]$githubRelease.body
  prerelease = ([bool]$githubRelease.prerelease).ToString().ToLowerInvariant()
}

$existingId = $null
if ($giteeRelease) {
  $existingId = $giteeRelease.id
  $giteeRelease = Invoke-GiteeApi "PATCH" "$api/releases/$existingId" $payload
} else {
  $payload.target_commitish = ([string]$githubRelease.target_commitish).Trim()
  $giteeRelease = Invoke-GiteeApi "POST" "$api/releases" $payload
}
Assert-ReleaseIdentity $giteeRelease $tag $existingId

$url = "$api/releases/$($giteeRelease.id)/attach_files"
$existing = @(Get-ReleaseAssets $url $headers | Where-Object { $assets.Name -ccontains $_.name })
$receipts = @{}
# Gitee 同名附件可有多个，只清理本次上传前已经确认的 ID，上传未确认时不删除旧附件
foreach ($asset in $assets) {
  $receipts[$asset.Name] = Upload-GiteeReleaseAsset $giteeRelease.id $asset
}
if ($existing.Count) {
  $current = @(Get-ReleaseAssets $url $headers)
  Assert-ReleaseAssets $current $assets $receipts -BeforeReplace $existing
  foreach ($old in $existing) {
    Remove-GiteeReleaseAsset $giteeRelease.id $old.id
  }
}
$final = @(Get-ReleaseAssets $url $headers)
Assert-ReleaseAssets $final $assets $receipts
Write-Output "Gitee Release 附件已核对：$tag"
