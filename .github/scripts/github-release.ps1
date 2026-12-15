<#
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : GitHub Release 创建、更新、读取与清理
 * @File          : github-release.ps1
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
#>

param(
  [Parameter(Mandatory = $true)][ValidateSet("Publish", "ExportNotes", "Delete")][string]$Action,
  [Parameter(Mandatory = $true)][string]$Tag,
  [string]$Name = "",
  [string]$BodyPath = "",
  [string]$OutputBodyPath = "",
  [string]$Title = "",
  [string]$AssetDirectory = "",
  [string]$TargetCommit = "",
  [string]$Version = "",
  [switch]$Prerelease
)

$ErrorActionPreference = "Stop"
. "$PSScriptRoot/release-assets.ps1"

$token = ([string]$env:GITHUB_TOKEN).Trim()
if (-not $token) {
  $token = ([string]$env:GH_TOKEN).Trim()
}
if (-not $token) {
  throw "缺少 GITHUB_TOKEN。"
}
$repository = ([string]$env:GITHUB_REPOSITORY).Trim()
if (-not $repository) {
  throw "缺少 GITHUB_REPOSITORY。"
}

$apiRoot = "https://api.github.com/repos/$repository"
$headers = @{
  Authorization = "Bearer $token"
  Accept = "application/vnd.github+json"
  "X-GitHub-Api-Version" = "2022-11-28"
  "User-Agent" = "Steam-Buff-Release-Automation"
}

function Invoke-GitHub($method, $path, $body = $null, $inFile = "", $contentType = "application/json", [switch]$AllowMissing) {
  $params = @{
    Method = $method
    Uri = if ($path -match '^https?://') { $path } else { "$apiRoot/$path" }
    Headers = $headers
  }
  if ($body -ne $null) {
    $params.Body = ($body | ConvertTo-Json -Depth 10 -Compress)
    $params.ContentType = "application/json"
  }
  if ($inFile) {
    $params.InFile = $inFile
    $params.ContentType = $contentType
  }
  return Invoke-ReleaseApi $params -AllowMissing:$AllowMissing
}

function Wait-ReleaseAssetsAbsent($releaseId, $assetNames, $maxAttempts = 10, $delaySeconds = 1) {
  $names = @($assetNames | ForEach-Object { [string]$_ } | Where-Object { $_ })
  if ($names.Count -eq 0) {
    return
  }
  for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    $remaining = @(Get-ReleaseAssets "$apiRoot/releases/$releaseId/assets" $headers | Where-Object { $names -ccontains $_.name })
    if ($remaining.Count -eq 0) {
      return
    }
    if ($attempt -lt $maxAttempts) {
      Start-Sleep -Seconds $delaySeconds
    }
  }
  $remainingNames = @($remaining | ForEach-Object { [string]$_.name } | Sort-Object -Unique)
  throw "等待 GitHub Release 资产删除超时，仍存在：$($remainingNames -join ', ')"
}

function Wait-ReleaseAssetDeleted($assetId, $assetName, $maxAttempts = 10, $delaySeconds = 1) {
  for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    $existing = Invoke-GitHub "GET" "releases/assets/$assetId" -AllowMissing
    if (-not $existing) {
      return
    }
    if ($attempt -lt $maxAttempts) {
      Start-Sleep -Seconds $delaySeconds
    }
  }
  throw "等待 GitHub Release 资产删除超时，资产仍可按 ID 读取：$assetName ($assetId)"
}

function Remove-ReleaseAssets($releaseId, $releaseAssets) {
  $items = @($releaseAssets | Where-Object { $_ -and $_.id })
  if ($items.Count -eq 0) {
    return
  }
  foreach ($existing in $items) {
    Invoke-GitHub "DELETE" "releases/assets/$($existing.id)" | Out-Null
    Wait-ReleaseAssetDeleted $existing.id ([string]$existing.name)
  }
  Wait-ReleaseAssetsAbsent $releaseId @($items | ForEach-Object { [string]$_.name })
}

function Publish-ReleaseAsset($releaseId, $asset, $name) {
  $uploadPath = "https://uploads.github.com/repos/$repository/releases/$releaseId/assets?name=$([uri]::EscapeDataString($name))"
  $receipt = Invoke-GitHub "POST" $uploadPath $null $asset.FullName "application/zip"
  Assert-ReleaseAsset $receipt $asset $name -GitHub
  return $receipt
}

function Get-Release($tag) {
  $release = Invoke-GitHub "GET" "releases/tags/$([uri]::EscapeDataString($tag))" -AllowMissing
  if ($null -ne $release) { Assert-ReleaseIdentity $release $tag }
  return $release
}

function Wait-ReleaseAbsent($tag, $maxAttempts = 10, $delaySeconds = 1) {
  for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    if (-not (Get-Release $tag)) {
      return
    }
    if ($attempt -lt $maxAttempts) {
      Start-Sleep -Seconds $delaySeconds
    }
  }
  throw "等待 GitHub Release 删除超时：$tag"
}

function Wait-TagAbsent($tag, $maxAttempts = 10, $delaySeconds = 1) {
  for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    $ref = Invoke-GitHub "GET" "git/ref/tags/$([uri]::EscapeDataString($tag))" -AllowMissing
    if (-not $ref) {
      return
    }
    if ($attempt -lt $maxAttempts) {
      Start-Sleep -Seconds $delaySeconds
    }
  }
  throw "等待 GitHub 标签删除超时：$tag"
}

function Remove-BetaReleaseAndTag($tag) {
  if ($tag -ne "beta-release") {
    throw "拒绝用 Beta 重建流程删除非 Beta Release：$tag"
  }
  $release = Get-Release $tag
  if ($release) {
    Invoke-GitHub "DELETE" "releases/$($release.id)" | Out-Null
    Wait-ReleaseAbsent $tag
  }
  $ref = Invoke-GitHub "GET" "git/ref/tags/$([uri]::EscapeDataString($tag))" -AllowMissing
  if ($ref) {
    Invoke-GitHub "DELETE" "git/refs/tags/$([uri]::EscapeDataString($tag))" | Out-Null
    Wait-TagAbsent $tag
  }
}

function Ensure-Tag($tag, $target, $allowMove) {
  if (-not $target) {
    throw "发布 $tag 缺少目标提交。"
  }
  $ref = Invoke-GitHub "GET" "git/ref/tags/$([uri]::EscapeDataString($tag))" -AllowMissing
  if (-not $ref) {
    Invoke-GitHub "POST" "git/refs" @{ ref = "refs/tags/$tag"; sha = $target } | Out-Null
    return
  }
  $currentSha = [string]$ref.object.sha
  if ($currentSha -eq $target) {
    return
  }
  if (-not $allowMove) {
    throw "正式标签 $tag 已存在且指向其他提交，拒绝覆盖。"
  }
  Invoke-GitHub "PATCH" "git/refs/tags/$([uri]::EscapeDataString($tag))" @{ sha = $target; force = $true } | Out-Null
}

function Publish-Release {
  if (-not $Name -or -not $BodyPath -or -not $AssetDirectory -or -not $TargetCommit -or -not $Version) {
    throw "Publish 需要 Name、BodyPath、AssetDirectory、TargetCommit 和 Version。"
  }
  $releaseVersion = $Version.Trim()
  if ($releaseVersion -notmatch '^\d+\.\d+\.\d+$') {
    throw "Release 版本号不是三段式版本：$releaseVersion"
  }
  if (-not (Test-Path -LiteralPath $BodyPath -PathType Leaf)) {
    throw "Release 正文不存在：$BodyPath"
  }
  $assets = @(Get-ReleasePackages $AssetDirectory $releaseVersion)

  $isBeta = $Tag -eq "beta-release"
  $body = Get-Content -LiteralPath $BodyPath -Raw
  $payload = @{
    tag_name = $Tag
    target_commitish = $TargetCommit
    name = $Name
    body = $body
    draft = $false
    prerelease = [bool]$Prerelease
  }
  $existingId = $null
  if ($isBeta) {
    Remove-BetaReleaseAndTag $Tag
    Ensure-Tag $Tag $TargetCommit $true
    $release = Invoke-GitHub "POST" "releases" $payload
  } else {
    Ensure-Tag $Tag $TargetCommit $false
    $release = Get-Release $Tag
    if ($release) {
      $existingId = $release.id
      $release = Invoke-GitHub "PATCH" "releases/$existingId" $payload
    } else {
      $release = Invoke-GitHub "POST" "releases" $payload
    }
  }
  Assert-ReleaseIdentity $release $Tag $existingId

  $url = "$apiRoot/releases/$($release.id)/assets"
  $existing = @(Get-ReleaseAssets $url $headers | Where-Object { $assets.Name -ccontains $_.name })
  $receipts = @{}
  # GitHub 不允许重名上传。先确认本次的两个附件，再逐个腾出正式名称并按新 ID 改名
  foreach ($asset in $assets) {
    $uploadName = $asset.Name
    if ($existing.name -ccontains $asset.Name) {
      $uploadName = "$($asset.Name).$([guid]::NewGuid().ToString('N')).pending"
      Write-Output "本次待替换附件：$uploadName"
    }
    $receipts[$asset.Name] = Publish-ReleaseAsset $release.id $asset $uploadName
  }
  if ($existing.Count) {
    $current = @(Get-ReleaseAssets $url $headers)
    Assert-ReleaseAssets $current $assets $receipts -GitHub -BeforeReplace $existing
  }
  foreach ($asset in $assets) {
    $receipt = $receipts[$asset.Name]
    if ($receipt.name -ceq $asset.Name) { continue }
    $old = @($existing | Where-Object { $_.name -ceq $asset.Name })
    Remove-ReleaseAssets $release.id $old
    $renamed = Invoke-GitHub "PATCH" "releases/assets/$($receipt.id)" @{ name = $asset.Name }
    Assert-ReleaseAsset $renamed $asset $asset.Name -GitHub
    if ($renamed.id -ne $receipt.id) { throw "GitHub 附件改名回执 ID 不一致：$($asset.Name)" }
  }
  $final = @(Get-ReleaseAssets $url $headers)
  Assert-ReleaseAssets $final $assets $receipts -GitHub
  Write-Output "GitHub Release 已更新：$Tag"
}

function Export-ReleaseNotes {
  if (-not $OutputBodyPath) {
    throw "ExportNotes 需要 OutputBodyPath。"
  }
  $release = Get-Release $Tag
  if (-not $release) {
    throw "找不到 GitHub Release：$Tag"
  }
  if ($Tag -eq "beta-release" -and -not [bool]$release.prerelease) {
    throw "beta Release 不是预发布状态，拒绝作为正式日志来源。"
  }
  $body = [string]$release.body
  if ($Title) {
    $bodyLines = @($body -split "`r?`n")
    $firstContentIndex = -1
    for ($index = 0; $index -lt $bodyLines.Count; $index++) {
      if (-not [string]::IsNullOrWhiteSpace($bodyLines[$index])) {
        $firstContentIndex = $index
        break
      }
    }
    $hasRecognizedTitle = $firstContentIndex -ge 0 -and $bodyLines[$firstContentIndex] -match '^\s*(?:#\s+.+|\*\*.+\*\*)\s*$'
    if ($hasRecognizedTitle) {
      $bodyLines[$firstContentIndex] = "**$Title**"
      $body = (($bodyLines -join [Environment]::NewLine).TrimEnd() + [Environment]::NewLine)
    } else {
      $fallbackLines = @(
        "**$Title**",
        "",
        "---",
        "",
        "## 其他",
        ""
      ) + $bodyLines
      $body = (($fallbackLines -join [Environment]::NewLine).TrimEnd() + [Environment]::NewLine)
    }
  }
  $parent = Split-Path -Parent $OutputBodyPath
  if (-not (Test-Path -LiteralPath $parent)) {
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
  }
  $utf8NoBom = [System.Text.UTF8Encoding]::new($false)
  [System.IO.File]::WriteAllText($OutputBodyPath, $body, $utf8NoBom)
  Write-Output "已导出 Release 日志：$OutputBodyPath"
}

function Delete-Release {
  $release = Get-Release $Tag
  if ($release) {
    Invoke-GitHub "DELETE" "releases/$($release.id)" | Out-Null
  }
  $ref = Invoke-GitHub "GET" "git/ref/tags/$([uri]::EscapeDataString($Tag))" -AllowMissing
  if ($ref) {
    Invoke-GitHub "DELETE" "git/refs/tags/$([uri]::EscapeDataString($Tag))" | Out-Null
  }
  Write-Output "GitHub Release 与标签已清理：$Tag"
}

switch ($Action) {
  "Publish" { Publish-Release }
  "ExportNotes" { Export-ReleaseNotes }
  "Delete" { Delete-Release }
}
