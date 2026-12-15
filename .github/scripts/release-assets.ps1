<#
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : GitHub 与 Gitee 的发布回执和附件契约
 * @File          : release-assets.ps1
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
#>

# 两个平台的发布接口均使用 200 查询或更新、201 创建、204 删除，只有指定的单项查询允许 404
function Invoke-ReleaseApi([hashtable]$Request, [switch]$AllowMissing, [switch]$Collection) {
  $response = Invoke-RestMethod @Request -SkipHttpErrorCheck -StatusCodeVariable status
  $method = $Request.Method
  if ($AllowMissing -and $method -eq "GET" -and $status -eq 404) {
    return $null
  }
  $expected = @{ GET = 200; PATCH = 200; POST = 201; DELETE = 204 }[$method]
  if ($status -ne $expected) {
    throw "HTTP $status，$method $($Request.Uri) 失败，请核对远端状态。"
  }
  if ($method -eq "DELETE") { return }
  # [PSCustomObject] 加速器也会匹配包装过的数组。使用真实类型，保留单项与列表的边界
  if ($Collection) {
    if ($response -isnot [array]) { throw "Release 附件列表格式错误：$($Request.Uri)" }
  } elseif ($response -isnot [System.Management.Automation.PSCustomObject]) {
    throw "$method $($Request.Uri) 没有返回有效的 JSON 对象。"
  }
  return ,$response
}

# 单项查询决定后续修改或删除的目标，查询和写入均须核实身份
function Assert-ReleaseIdentity($release, $tag, $expectedId) {
  if (($release.id -isnot [long] -and $release.id -isnot [int]) -or $release.id -le 0 -or
      ($null -ne $expectedId -and $release.id -ne $expectedId) -or
      $release.tag_name -isnot [string] -or $release.tag_name -cne $tag) {
    throw "Release 回执的 ID 或标签与目标不符：$tag"
  }
}

function Get-ReleasePackages($directory, $version) {
  if (-not (Test-Path -LiteralPath $directory -PathType Container)) {
    throw "Release 附件目录不存在：$directory"
  }
  $assets = @(Get-ChildItem -LiteralPath $directory -File -Filter "*.zip" | Sort-Object Name)
  $expected = @(
    "SteamBuff_${version}_Release.zip",
    "SteamBuff_${version}_SourceCode.zip"
  )
  if ($assets.Count -ne 2) {
    throw "Release 必须包含两个 zip 附件，当前为 $($assets.Count) 个。"
  }
  if (Compare-Object -ReferenceObject $expected -DifferenceObject $assets.Name -CaseSensitive) {
    throw "Release 附件名称不符合版本契约，必须为：$($expected -join '、')。"
  }
  if ($assets | Where-Object { $_.Length -eq 0 }) {
    throw "Release 附件不能为空。"
  }
  return $assets
}

# 两个平台都支持每页 100 项，需读取所有页才能识别旧的同名附件
function Get-ReleaseAssets($url, $headers) {
  $seen = @{}
  for ($page = 1; ; $page++) {
    $items = Invoke-ReleaseApi @{ Method = "GET"; Uri = "${url}?per_page=100&page=$page"; Headers = $headers } -Collection
    foreach ($item in $items) {
      if ($item -isnot [System.Management.Automation.PSCustomObject] -or
          ($item.id -isnot [long] -and $item.id -isnot [int]) -or $item.id -le 0 -or
          $item.name -isnot [string] -or -not $item.name -or $seen.ContainsKey($item.id)) {
        throw "Release 附件记录无效或重复：$url 第 $page 页。"
      }
      $seen[$item.id] = $true
      $item
    }
    if ($items.Count -lt 100) { break }
  }
}

function Assert-ReleaseAsset($receipt, $file, $name, [switch]$GitHub) {
  if ($receipt -isnot [System.Management.Automation.PSCustomObject] -or ($receipt.id -isnot [long] -and $receipt.id -isnot [int]) -or
      $receipt.id -le 0 -or $receipt.name -isnot [string] -or $receipt.name -cne $name -or
      ($receipt.size -isnot [long] -and $receipt.size -isnot [int]) -or $receipt.size -ne $file.Length -or
      ($GitHub -and ($receipt.state -isnot [string] -or $receipt.state -cne "uploaded"))) {
    throw "Release 附件回执异常，请核对 $name 的 ID、文件名、大小及上传状态。"
  }
}

function Assert-ReleaseAssets($items, $files, $receipts, [switch]$GitHub, [array]$BeforeReplace) {
  # 上传期间旧附件可能被改名，只有原 ID 仍属于同名文件时才能按旧清单清理
  foreach ($old in $BeforeReplace) {
    if (-not ($items | Where-Object { $_.id -eq $old.id -and $_.name -ceq $old.name }) -or $receipts.Values.id -contains $old.id) {
      throw "旧附件已发生变化，停止替换：$($old.name) ($($old.id))"
    }
  }
  foreach ($file in $files) {
    $receipt = $receipts[$file.Name]
    if ($BeforeReplace) {
      # 清理前可能存在同名旧文件，GitHub 新文件还使用临时名称。按本次上传 ID 复核两份文件
      $uploaded = @($items | Where-Object { $_.id -eq $receipt.id })
      Assert-ReleaseAsset $uploaded[0] $file $receipt.name -GitHub:$GitHub
      continue
    }
    $matching = @($items | Where-Object { $_.name -ceq $file.Name })
    if ($matching.Count -ne 1 -or $matching[0].id -ne $receipt.id) {
      throw "Release 最终清单未唯一匹配上传回执：$($file.Name)"
    }
    Assert-ReleaseAsset $matching[0] $file $file.Name -GitHub:$GitHub
  }
}
