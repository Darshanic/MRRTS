$ErrorActionPreference = 'Stop'

$trainsPath = 'e:\MRRTS\MRRTS Trains.txt'
$timetablePath = 'e:\MRRTS\Timetable.txt'
$outPath = 'e:\MRRTS\published_operating_timetable.csv'

function Clean([string]$s){
  if($null -eq $s){ return '' }
  return ($s -replace '^\s+|\s+$','')
}

function Normalize-Station([string]$name){
  $n = Clean($name)
  if(-not $n){ return '' }

  $n = $n -replace '\b(Jn|JN|Junction|Station|Central)\b',''
  $n = $n -replace '\s{2,}',' '
  $n = Clean($n)

  switch -Regex ($n) {
    '^Mysuru\s*[Tt]$' { return 'Mysuru' }
    '^Mysuru\s*Exchange$' { return 'Mysuru Exchange' }
    '^Shr?irangapattana$' { return 'Srirangapattana' }
    '^Mandya\s*Central$' { return 'Mandya' }
    '^K R Pete$|^K R Pet$|^Krishnarajapete\s*$' { return 'Krishnarajapete' }
    '^K R S$|^Krishna Raja Sagara$|^Krishnarajasagara$' { return 'Krishnarajasagara' }
    '^Maddur$|^Madduru$' { return 'Madduru' }
    '^Induvalu$|^Induvalu Jn$' { return 'Induvalu' }
    '^Nagamangala$|^Nagamangala Jn$' { return 'Nagamangala' }
    '^Malavalli$|^Malavalli Jn$' { return 'Malavalli' }
    default { return $n }
  }
}

function Parse-TimeMinutes([string]$t){
  $x = Clean($t)
  if($x -match '^(\d{1,2}):(\d{2})$'){
    return ([int]$Matches[1] * 60 + [int]$Matches[2])
  }
  return $null
}

# Metadata from Timetable.txt
$trainMeta = @{}
Get-Content -Path $timetablePath | ForEach-Object {
  $ln = $_
  # Fields: TrainNo Origin Via Destination Name Arrival Departure Days ...
  if($ln -notmatch '^\s*(\d{5})\t([^\t]*)\t([^\t]*)\t([^\t]*)\t([^\t]*)\t([^\t]*)\t([^\t]*)\t([^\t]*)'){ return }
  $tno = Clean($Matches[1])
  $origin = Clean($Matches[2])
  $viaTxt = Clean($Matches[3])
  $destination = Clean($Matches[4])
  $name = Clean($Matches[5])
  $days = Clean($Matches[8])

  if(-not $trainMeta.ContainsKey($tno)){
    $trainMeta[$tno] = [pscustomobject]@{
      TrainNo = $tno
      Origin = Normalize-Station($origin)
      Destination = Normalize-Station($destination)
      Name = $name
      Days = if($days){$days}else{'Daily'}
      ViaHint = Normalize-Station($viaTxt)
    }
  }
}

# Parse paired train stop tables from MRRTS Trains.txt
$lines = Get-Content -Path $trainsPath
$headerIdx = for($i=0; $i -lt $lines.Count; $i++){
  if($lines[$i] -match '^\s*(\d{5})\b' -and $lines[$i] -match '\b\d{5}\b.*\b\d{5}\b'){ $i }
}

$stopsByTrain = @{}

foreach($h in $headerIdx){
  $header = $lines[$h]
  $nums = [regex]::Matches($header, '\b\d{5}\b') | ForEach-Object { $_.Value }
  if($nums.Count -lt 2){ continue }

  $t1 = $nums[0]
  $t2 = $nums[1]

  $stationStart = -1
  $totalIdx = -1
  for($j=$h; $j -lt [Math]::Min($h + 170, $lines.Count); $j++){
    if($lines[$j] -match '^\s*Station\s+Arrival\s+Departure'){ $stationStart = $j + 1; continue }
    if($stationStart -gt 0 -and $lines[$j] -match '^\s*Total Distance\s+Average Speed'){ $totalIdx = $j; break }
  }
  if($stationStart -lt 0 -or $totalIdx -lt 0){ continue }

  if(-not $stopsByTrain.ContainsKey($t1)){ $stopsByTrain[$t1] = New-Object System.Collections.Generic.List[object] }
  if(-not $stopsByTrain.ContainsKey($t2)){ $stopsByTrain[$t2] = New-Object System.Collections.Generic.List[object] }

  for($k=$stationStart; $k -lt $totalIdx; $k++){
    $ln = $lines[$k]
    if([string]::IsNullOrWhiteSpace($ln)){ continue }

    $pat = '^\s*(?<s1>[^\t]+)\t(?<a1>[^\t]*)\t(?<d1>[^\t]*)\t(?<pf1>[^\t]*)\t(?<dist1>[^\t]*)\t{2,}(?<s2>[^\t]+)\t(?<a2>[^\t]*)\t(?<d2>[^\t]*)\t(?<pf2>[^\t]*)\t(?<dist2>[^\t]*)'
    if($ln -notmatch $pat){ continue }

    $s1 = Normalize-Station($Matches['s1'])
    $a1 = Clean($Matches['a1'])
    $d1 = Clean($Matches['d1'])

    $s2 = Normalize-Station($Matches['s2'])
    $a2 = Clean($Matches['a2'])
    $d2 = Clean($Matches['d2'])

    if($s1){ $stopsByTrain[$t1].Add([pscustomobject]@{ Station=$s1; Arrival=$a1; Departure=$d1 }) }
    if($s2){ $stopsByTrain[$t2].Add([pscustomobject]@{ Station=$s2; Arrival=$a2; Departure=$d2 }) }
  }
}

$keyStations = @('Mandya','Induvalu','Malavalli','Madduru','Srirangapattana','Arakere','Nagamangala','Melukote','Pandavapura','Krishnarajasagara')
$keySet = @{}
$keyStations | ForEach-Object { $keySet[$_] = $true }

function Build-Via($stops){
  if($stops.Count -le 2){ return '' }

  $mid = $stops | Select-Object -Skip 1 -First ($stops.Count - 2)
  $picked = New-Object System.Collections.Generic.List[string]

  foreach($s in $mid){
    $st = $s.Station
    $arr = Parse-TimeMinutes($s.Arrival)
    $dep = Parse-TimeMinutes($s.Departure)
    $longHalt = $false
    if($arr -ne $null -and $dep -ne $null){
      $halt = $dep - $arr
      if($halt -lt 0){ $halt += 1440 }
      if($halt -ge 3){ $longHalt = $true }
    }

    if($keySet.ContainsKey($st) -or $longHalt){
      if(-not $picked.Contains($st)){ $picked.Add($st) }
    }
  }

  if($picked.Count -eq 0){
    foreach($s in ($mid | Select-Object -First 2)){
      if(-not $picked.Contains($s.Station)){ $picked.Add($s.Station) }
    }
  }

  return (($picked | Select-Object -First 2) -join ' | ')
}

# Build station-wise output with required columns only
$outRows = New-Object System.Collections.Generic.List[object]
$allStations = ($stopsByTrain.Values | ForEach-Object { $_ | ForEach-Object { $_.Station } }) | Sort-Object -Unique

foreach($station in $allStations){
  # station marker row
  $outRows.Add([pscustomobject]@{
    'Train No' = "Station: $station"
    'Origin' = ''
    'Via' = ''
    'Destination' = ''
    'Name' = ''
    'Arrival' = ''
    'Departure' = ''
    'Days' = ''
  })

  $stationRows = New-Object System.Collections.Generic.List[object]

  foreach($kv in $stopsByTrain.GetEnumerator()){
    $trainNo = $kv.Key
    $stops = $kv.Value

    $match = $stops | Where-Object { $_.Station -eq $station } | Select-Object -First 1
    if(-not $match){ continue }

    $meta = $null
    if($trainMeta.ContainsKey($trainNo)){ $meta = $trainMeta[$trainNo] }

    $origin = if($meta){$meta.Origin}else{$stops[0].Station}
    $destination = if($meta){$meta.Destination}else{$stops[$stops.Count - 1].Station}
    $name = if($meta){$meta.Name}else{''}
    $days = if($meta){$meta.Days}else{'Daily'}
    $via = Build-Via -stops $stops

    $arrSort = Parse-TimeMinutes($match.Arrival)
    if($arrSort -eq $null){ $arrSort = 1440 }

    $stationRows.Add([pscustomobject]@{
      TrainNo = $trainNo
      Origin = $origin
      Via = $via
      Destination = $destination
      Name = $name
      Arrival = $match.Arrival
      Departure = $match.Departure
      Days = $days
      SortArrival = $arrSort
    })
  }

  foreach($r in ($stationRows | Sort-Object SortArrival, TrainNo)){
    $outRows.Add([pscustomobject]@{
      'Train No' = $r.TrainNo
      'Origin' = $r.Origin
      'Via' = $r.Via
      'Destination' = $r.Destination
      'Name' = $r.Name
      'Arrival' = $r.Arrival
      'Departure' = $r.Departure
      'Days' = $r.Days
    })
  }

  1..3 | ForEach-Object {
    $outRows.Add([pscustomobject]@{
      'Train No' = ''
      'Origin' = ''
      'Via' = ''
      'Destination' = ''
      'Name' = ''
      'Arrival' = ''
      'Departure' = ''
      'Days' = ''
    })
  }
}

$outRows | Export-Csv -Path $outPath -NoTypeInformation -Encoding UTF8

"CSV generated: $outPath"
"Station sections: $($allStations.Count)"
"Rows: $($outRows.Count)"

