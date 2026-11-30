#requires -Version 5.1
[CmdletBinding()]
param([switch]$AutorizarTorre, [string]$NombreTorreAutorizado, [string]$CandidatoAutorizado)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$base = '25140001f002e0882bdd905808557f17f4af7ae6'
function Assert-Torre([string]$Nombre, [string]$NombreWindows, [string[]]$Procesadores, [string[]]$Graficas, [double]$RamGiB) {
    if (!$Nombre -or $Nombre -eq 'NOTEBOOKTOMAS' -or $Nombre -ne $NombreWindows -or $RamGiB -le 0 -or
        $Procesadores.Count -ne 1 -or $Procesadores[0] -notmatch '^AMD Ryzen 5 5500(?: 6-Core Processor)?$' -or
        $Graficas -notcontains 'NVIDIA GeForce RTX 3070') { throw 'El equipo no coincide con la torre autorizada.' }
}
function Assert-Autorizacion([string]$NombreReal, [string]$NombreAutorizado, [string]$CommitReal, [string]$CommitAutorizado) {
    if (!$NombreAutorizado -or $NombreReal -ne $NombreAutorizado -or $CommitReal -cne $CommitAutorizado) {
        throw 'Indique el nombre de la torre y el SHA completo autorizado.'
    }
}
function Assert-Espacio([long]$Disponible, [long]$Minimo, [string]$Unidad) {
    if ($Disponible -lt $Minimo) { throw ("Espacio insuficiente en {0}. Se requieren {1} GiB libres." -f $Unidad,($Minimo/1GB)) }
}
$equipo = Get-CimInstance Win32_ComputerSystem
$cpu = @(Get-CimInstance Win32_Processor | ForEach-Object { $_.Name.Trim() })
$gpu = @(Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name.Trim() })
$ram = [math]::Round($equipo.TotalPhysicalMemory / 1GB, 2)
if (!$equipo.Name -or !$cpu.Count -or !$gpu.Count -or $ram -le 0) { throw 'Hardware sin identificar.' }
Write-Host ("Equipo: {0} | CPU: {1} | RAM: {2} GiB | GPU: {3}" -f $equipo.Name, ($cpu -join ', '), $ram, ($gpu -join ', '))
Assert-Torre $equipo.Name $env:COMPUTERNAME $cpu $gpu $ram
$root = Join-Path $env:LOCALAPPDATA 'FletesA1'
$volumen = [IO.Path]::GetPathRoot($root)
$drive = New-Object IO.DriveInfo($volumen)
Write-Host ("Disponibles: {0:N1} GiB en {1}. Reserva estimada para cinco AVD y dos builds: 70 GiB." -f ($drive.AvailableFreeSpace/1GB),$volumen)
if (!$AutorizarTorre) { Write-Host 'Solo inventario.'; return }
Assert-Autorizacion $equipo.Name $NombreTorreAutorizado $base $CandidatoAutorizado
Assert-Espacio $drive.AvailableFreeSpace 70GB $volumen
foreach ($otro in @($env:TEMP,$env:ProgramFiles)) {
    $unidad = [IO.Path]::GetPathRoot($otro)
    if ($unidad -ne $volumen) { Assert-Espacio ([IO.DriveInfo]::new($unidad).AvailableFreeSpace) 8GB $unidad }
}
$utf8 = New-Object Text.UTF8Encoding($false)
function Sha([byte[]]$Bytes) {
    $hash = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($hash.ComputeHash($Bytes)).Replace('-','').ToLowerInvariant() }
    finally { $hash.Dispose() }
}
function Run([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program devolvió $LASTEXITCODE" }
}
function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') + ';' + $env:Path
}
function Install-Tool([string]$Id, [string]$Version) {
    Run winget.exe @('install','--id',$Id,'--exact','--version',$Version,'--source','winget','--accept-source-agreements','--accept-package-agreements')
    Refresh-Path
}
Get-Command winget.exe -ErrorAction Stop | Out-Null
if (!(Get-Command git.exe -ErrorAction SilentlyContinue)) { Install-Tool 'Git.Git' '2.56.1' }
$node = Get-Command node.exe -ErrorAction SilentlyContinue
if (!$node -or (& $node.Source -p "process.versions.node.split('.')[0]") -ne '22') {
    Install-Tool 'OpenJS.NodeJS.22' '22.23.5'
}
if ((& node.exe -p "process.versions.node.split('.')[0]") -ne '22') { throw 'No se encontró Node 22 activo.' }
Get-Command npm.cmd -ErrorAction Stop | Out-Null
function Find-Java21 {
    $homes = @($env:JAVA_HOME) + @(Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium\jdk-21*" -Directory -ErrorAction SilentlyContinue | ForEach-Object FullName)
    foreach ($candidate in $homes) {
        if ($candidate -and (Test-Path "$candidate\bin\javac.exe") -and (Test-Path "$candidate\release")) {
            if (Select-String -LiteralPath "$candidate\release" -Pattern '^JAVA_VERSION="21[."]' -Quiet) { return $candidate }
        }
    }
}
$java = Find-Java21
if (!$java) { Install-Tool 'EclipseAdoptium.Temurin.21.JDK' '21.0.13.9'; $java = Find-Java21 }
if (!$java) { throw 'JDK 21 no localizado.' }
$env:JAVA_HOME = $java
$env:Path = "$java\bin;" + $env:Path
$run = Join-Path $root ('ensayo-' + [guid]::NewGuid().ToString('N').Substring(0,12))
New-Item -ItemType Directory -Path $run -Force | Out-Null
$src = Join-Path $run 'origen'
Run git.exe @('clone','--no-checkout','https://github.com/ratatecuala/calculadora-de-costos-log.git',$src)
Run git.exe @('-C',$src,'config','core.autocrlf','false')
Run git.exe @('-C',$src,'checkout','--detach',$base)
$commit = (Run git.exe @('-C',$src,'rev-parse','HEAD')).Trim()
if ($commit -cne $base) { throw 'El checkout no coincide con el candidato autorizado.' }
Run git.exe @('-C',$src,'diff','--exit-code','HEAD','--')
$base65 = '3dfd932835c6b91c370b389254e3375b48c1516b'
$base57 = '751b7184fcc7b1690514963ca3ff4d79a4cb3e6c'
foreach ($referencia in @($base65,$base57)) { Run git.exe @('-C',$src,'cat-file','-e',($referencia + '^{commit}')) }
Run git.exe @('-C',$src,'diff','--exit-code',$base65,'HEAD','--','src/engine','src/web/session.ts','src/web/storage.ts','src/shared/snapshot.ts','src/shared/modalidad.ts','docs/casos-dorados-a89','scripts/aceptacion-a89')
Run git.exe @('-C',$src,'diff','--exit-code',$base57,'HEAD','--','scripts/ci-medicion/fixtures/antes-de-a92.json')
[ordered]@{ nombre=$equipo.Name; cpu=$cpu; gpu=$gpu; ramGiB=$ram; libreGiB=[math]::Floor($drive.AvailableFreeSpace/1GB); commit=$commit; git=(Run git.exe @('--version')); node=(Run node.exe @('--version')); npm=(Run npm.cmd @('--version')); java=(Get-Content "$java\release" | Select-String '^JAVA_VERSION=') -as [string] } | ConvertTo-Json | Set-Content "$run\entorno.json" -Encoding UTF8
$wrapper = Join-Path $src 'android\gradle\wrapper'
if ((Get-FileHash "$wrapper\gradle-wrapper.jar").Hash -ne '7d3a4ac4de1c32b59bc6a4eb8ecb8e612ccd0cf1ae1e99f66902da64df296172') { throw 'Wrapper Gradle inesperado.' }
$props = "$wrapper\gradle-wrapper.properties"
$gradleUrl = 'https://services.gradle.org/distributions/gradle-8.14.3-all.zip'
$esperado = 'ed1a8d686605fd7c23bdf62c7fc7add1c5b23b2bbc3721e661934ef4a4911d7c'
$propsText = [IO.File]::ReadAllLines($props)
if (@($propsText -match '^distributionUrl=').Count -ne 1 -or $propsText -cnotcontains ('distributionUrl=' + $gradleUrl.Replace(':','\:'))) { throw 'URL de Gradle inesperada.' }
$sumas = @($propsText -match '^distributionSha256Sum=')
if ($sumas.Count -and ($sumas.Count -ne 1 -or $sumas[0] -cne "distributionSha256Sum=$esperado")) { throw 'Checksum Gradle inesperado.' }
$env:GRADLE_USER_HOME = Join-Path $run 'gradle'
# El wrapper identifica la URL por MD5 en base 36. La integridad del ZIP se comprueba por SHA-256.
$clave = (Run node.exe @('-e',"const h=require('node:crypto').createHash('md5').update(process.argv[1]).digest('hex'); console.log(BigInt('0x'+h).toString(36))",$gradleUrl)).Trim()
if ($clave -notmatch '^[0-9a-z]{1,26}$') { throw 'Identificador inesperado de caché Gradle.' }
$gradleDir = Join-Path $env:GRADLE_USER_HOME "wrapper\dists\gradle-8.14.3-all\$clave"
New-Item -ItemType Directory -Path $gradleDir | Out-Null
$gradleZip = Join-Path $gradleDir 'gradle-8.14.3-all.zip'
Invoke-WebRequest -UseBasicParsing $gradleUrl -OutFile $gradleZip
if ((Get-FileHash -LiteralPath $gradleZip).Hash -ne $esperado) { throw 'Distribución Gradle sin verificar.' }
$sdk = Join-Path $root 'sdk'
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$env:ANDROID_USER_HOME = Join-Path $root 'usuario-android'
$env:ANDROID_AVD_HOME = Join-Path $root 'avd'
foreach ($dir in @($sdk,$env:ANDROID_USER_HOME,$env:ANDROID_AVD_HOME,$env:GRADLE_USER_HOME)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
}
$tools = Join-Path $run 'cmdline-tools\15859902'
if (!(Test-Path "$tools\bin\sdkmanager.bat")) {
    $zip = Join-Path $run 'android-tools.zip'
    Invoke-WebRequest -UseBasicParsing 'https://dl.google.com/android/repository/commandlinetools-win-15859902_latest.zip' -OutFile $zip
    if ((Get-FileHash $zip).Hash -ne '90ae805d20434428bffcb699c290860f19bb5f66a67e6b330067e3de801fb04a') { throw 'Herramientas SDK con checksum distinto al oficial.' }
    Expand-Archive -LiteralPath $zip -DestinationPath "$run\extraido"
    New-Item -ItemType Directory -Path (Split-Path $tools) -Force | Out-Null
    if (Test-Path -LiteralPath $tools) { throw 'Instalación parcial de herramientas SDK; se conservó para diagnóstico.' }
    Move-Item -LiteralPath "$run\extraido\cmdline-tools" -Destination $tools
}
$manager = "$tools\bin\sdkmanager.bat"
# Las licencias oficiales se muestran al propietario en la primera ejecución.
Run $manager @("--sdk_root=$sdk",'--licenses')
$packages = @('platform-tools','emulator','platforms;android-36','build-tools;35.0.0')
foreach ($api in 33..36) { $packages += "system-images;android-$api;google_apis;x86_64" }
Run $manager (@("--sdk_root=$sdk") + $packages)
$avdmanager = "$tools\bin\avdmanager.bat"
foreach ($profile in @('E33','E34','E35','E36','L33')) {
    $name = "FletesA1_$profile"
    $api = $profile.Substring(1)
    $ini = Join-Path $env:ANDROID_AVD_HOME "$name.avd\config.ini"
    if (!(Test-Path -LiteralPath $ini)) {
        'no' | & $avdmanager create avd --name $name --package "system-images;android-$api;google_apis;x86_64" --device 'pixel_7'
        if ($LASTEXITCODE -ne 0) { throw "Falló la creación de $name" }
    }
    $lines = [IO.File]::ReadAllLines($ini)
    $imageLine = @($lines | Where-Object { $_ -match '^image\.sysdir\.1\s*=' }) -join ''
    if ($imageLine.Replace('\','/') -notmatch "system-images/android-$api/google_apis/x86_64") { throw "Imagen inesperada en $name" }
    if ($profile -eq 'L33') {
        $settings = [ordered]@{'hw.ramSize'='2048';'hw.cpu.ncore'='2';'hw.lcd.width'='720';'hw.lcd.height'='1600';'showDeviceFrame'='no';'skin.dynamic'='yes';'skin.name'='720x1600';'skin.path'='_no_skin'}
        $keep = foreach ($line in $lines) { if (!$settings.Contains(($line -split '=',2)[0].Trim())) { $line } }
        $updated = @($keep) + @($settings.Keys | ForEach-Object { "$_=$($settings[$_])" })
        [IO.File]::WriteAllLines($ini, [string[]]$updated, $utf8)
    }
}
Run "$sdk\emulator\emulator.exe" @('-list-avds')
$accel = & "$sdk\emulator\emulator.exe" -accel-check
$accelCode = $LASTEXITCODE
$accel | Set-Content "$run\aceleracion.txt" -Encoding UTF8
if ($accelCode -ne 0) { Write-Warning 'Aceleración pendiente. Se continúa con la compilación y se conserva el diagnóstico.' }
Write-Host "Perfiles en $env:ANDROID_AVD_HOME. No se iniciaron ni se conectó un teléfono."
$records = @()
for ($i=1; $i -le 2; $i++) {
    $work = Join-Path $run "build$i"
    Run git.exe @('-C',$src,'worktree','add','--detach',$work,$commit)
    Push-Location $work
    try {
        Run npm.cmd @('ci','--no-fund','--no-audit')
        Run npm.cmd @('run','android:bases')
        Run npm.cmd @('run','android:apk')
        $meta = Get-Content 'salida-android\medicion-a1-debug.json' -Raw -Encoding UTF8 | ConvertFrom-Json
        $apk = (Resolve-Path 'salida-android\medicion-a1-debug.apk').Path
        $digest = (Get-FileHash $apk).Hash.ToLowerInvariant()
        if ($meta.commit -ne $commit -or $meta.arbolConCambiosLocales -or $digest -ne $meta.sha256 -or !$meta.bundle) { throw 'Trazabilidad de APK incompleta.' }
        $cert = @(Run "$sdk\build-tools\35.0.0\apksigner.bat" @('verify','--verbose','--print-certs',$apk))
        $cert | Set-Content "$run\certificado-$i.txt" -Encoding UTF8
        $manifest = @(Run "$tools\bin\apkanalyzer.bat" @('manifest','print',$apk))
        $manifest | Set-Content "$run\manifiesto-$i.xml" -Encoding UTF8
        [xml]$xml = $manifest -join [Environment]::NewLine
        $ns = 'http://schemas.android.com/apk/res/android'
        $permissions = @($xml.DocumentElement.SelectNodes("*[starts-with(local-name(),'uses-permission')]") | ForEach-Object { $_.GetAttribute('name',$ns) })
        if ($xml.manifest.'uses-sdk'.GetAttribute('minSdkVersion',$ns) -ne '33' -or $xml.manifest.'uses-sdk'.GetAttribute('targetSdkVersion',$ns) -ne '36') { throw 'SDK mínimo u objetivo distinto del acta.' }
        $inesperados = @($permissions | Where-Object { $_ -cne 'app.medicion.privada.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION' })
        if ($inesperados.Count) { throw ('Permiso efectivo inesperado: ' + ($inesperados -join ', ')) }
        $providers = @($xml.manifest.application.SelectNodes('provider') | Where-Object { $_.GetAttribute('name',$ns) -eq 'androidx.core.content.FileProvider' })
        if ($providers.Count -ne 1 -or $providers[0].GetAttribute('authorities',$ns) -ne 'app.medicion.privada.fileprovider' -or
            $providers[0].GetAttribute('exported',$ns) -ne 'false' -or $providers[0].GetAttribute('grantUriPermissions',$ns) -ne 'true') { throw 'FileProvider efectivo inesperado.' }
        $enlaces = @($providers[0].SelectNodes('meta-data') | Where-Object { $_.GetAttribute('name',$ns) -eq 'android.support.FILE_PROVIDER_PATHS' })
        if ($enlaces.Count -ne 1 -or $enlaces[0].GetAttribute('resource',$ns) -ne '@xml/file_paths') { throw 'Rutas de FileProvider sin identificar.' }
        $rutas = @(Run "$tools\bin\apkanalyzer.bat" @('resources','xml','--file','res/xml/file_paths.xml',$apk))
        $rutas | Set-Content "$run\rutas-$i.xml" -Encoding UTF8
        [xml]$paths = $rutas -join [Environment]::NewLine
        $entradas = @($paths.DocumentElement.SelectNodes('*') | ForEach-Object { $_.LocalName + '=' + $_.GetAttribute('path') })
        if ($paths.DocumentElement.Name -ne 'paths' -or $entradas.Count -ne 2 -or $entradas -cnotcontains 'external-path=Documents/Medición/' -or $entradas -cnotcontains 'cache-path=exportacion/') { throw 'Rutas efectivas de exportación inesperadas.' }
        if ($xml.DocumentElement.GetAttribute('package') -ne 'app.medicion.privada' -or $xml.manifest.application.GetAttribute('allowBackup',$ns) -ne 'false') { throw 'Identidad o respaldo Android incorrectos.' }
        $signerHash = @($cert | ForEach-Object { if ($_ -match '^Signer #1 certificate SHA-256 digest:\s*([a-fA-F0-9]{64})$') { $Matches[1].ToLowerInvariant() } })
        if ($signerHash.Count -ne 1) { throw 'Falta huella del certificado.' }
        $records += [pscustomobject]@{compilacion=$i;commit=$commit;sha256=$digest;certificado=$signerHash[0];apk=$apk;permisos=$permissions}
    } finally { Pop-Location }
}
$records | ConvertTo-Json -Depth 4 | Set-Content "$run\compilaciones.json" -Encoding UTF8
if ($records[0].certificado -ne $records[1].certificado) { throw 'Certificados diferentes. Conservar ambas salidas.' }
function Payload([string]$ArchivePath) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::OpenRead($ArchivePath)
    $entries = [Collections.Generic.Dictionary[string,string]]::new([StringComparer]::Ordinal)
    try {
        foreach ($entry in $archive.Entries) {
            if (!$entry.Name -or $entry.FullName -cmatch '^META-INF/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC))$') { continue }
            $stream = $entry.Open()
            $hash = [Security.Cryptography.SHA256]::Create()
            try { $entries.Add($entry.FullName, [BitConverter]::ToString($hash.ComputeHash($stream))) }
            finally { $hash.Dispose(); $stream.Dispose() }
        }
    } finally { $archive.Dispose() }
    return ,$entries
}
$left = Payload $records[0].apk
$right = Payload $records[1].apk
$diff = @(
    foreach ($key in $left.Keys) {
        if (!$right.ContainsKey($key) -or $left[$key] -ne $right[$key]) { $key }
    }
    foreach ($key in $right.Keys) { if (!$left.ContainsKey($key)) { $key } }
)
$diff | Set-Content "$run\entradas-distintas.txt" -Encoding UTF8
if ($diff.Count) { throw "Contenido distinto entre compilaciones. Revisar $run." }
if ($records[0].sha256 -ne $records[1].sha256) {
    Write-Warning "Contenido de entradas coincidente; queda explicar la diferencia binaria de empaquetado o firma. Evidencia en $run."
} else { Write-Host "Dos compilaciones idénticas. Evidencia en $run." }
Write-Host "Usar exclusivamente la primera APK y su SHA-256 para los seis perfiles."
