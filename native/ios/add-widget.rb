# 홈 화면 위젯(GalogWidget) 대상을 Xcode 프로젝트에 붙입니다 — Codemagic 빌드 때만 돌립니다(2026-11-23).
# 프로젝트 파일(App.xcodeproj)을 저장소에서 손으로 고치지 않으려고, 빌드 기계에 있는 xcodeproj(CocoaPods 와 함께 깔림)로 붙입니다.
# 이미 붙어 있으면 아무것도 하지 않습니다.
require 'xcodeproj'

proj_path = File.join(__dir__, 'App', 'App.xcodeproj')
proj = Xcodeproj::Project.open(proj_path)
if proj.targets.any? { |t| t.name == 'GalogWidget' }
  puts '위젯 대상이 이미 있습니다'
  exit 0
end
app = proj.targets.find { |t| t.name == 'App' } or abort('App 대상을 찾지 못했습니다')
app_cfg = app.build_configurations.first.build_settings

widget = proj.new_target(:app_extension, 'GalogWidget', :ios, '17.0')   # 위젯 편집에서 서비스 고르기(App Intents) — iOS 17 부터. 앱은 그대로 15 부터(2026-11-25)
group = proj.main_group.find_subpath('GalogWidget', true)
group.set_source_tree('<group>')
group.set_path('GalogWidget')
swift = group.new_reference('GalogWidget.swift')
group.new_reference('Info.plist')
group.new_reference('GalogWidget.entitlements')
widget.add_file_references([swift])
%w[WidgetKit SwiftUI AppIntents].each do |fw|
  ref = proj.frameworks_group.new_file("System/Library/Frameworks/#{fw}.framework", :sdk_root)
  widget.frameworks_build_phase.add_file_reference(ref, true)
end

widget.build_configurations.each do |c|
  s = c.build_settings
  s['PRODUCT_BUNDLE_IDENTIFIER'] = 'kr.galog.app.widget'
  s['PRODUCT_NAME'] = '$(TARGET_NAME)'
  s['INFOPLIST_FILE'] = 'GalogWidget/Info.plist'
  s['GENERATE_INFOPLIST_FILE'] = 'NO'
  s['SWIFT_VERSION'] = '5.0'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '17.0'
  s['CODE_SIGN_ENTITLEMENTS'] = 'GalogWidget/GalogWidget.entitlements'   # 앱과 함께 쓰는 공간(group.kr.galog.app)
  s['TARGETED_DEVICE_FAMILY'] = app_cfg['TARGETED_DEVICE_FAMILY'] || '1,2'
  s['MARKETING_VERSION'] = app_cfg['MARKETING_VERSION'] || '1.0'
  s['CURRENT_PROJECT_VERSION'] = app_cfg['CURRENT_PROJECT_VERSION'] || '1'
  s['CODE_SIGN_STYLE'] = 'Automatic'
  s['SKIP_INSTALL'] = 'YES'
  s['APPLICATION_EXTENSION_API_ONLY'] = 'YES'
  s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
  s['ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME'] = nil
  s['ASSETCATALOG_COMPILER_WIDGET_BACKGROUND_COLOR_NAME'] = nil
end

# 앱 안에 위젯을 함께 담기(Embed Foundation Extensions) + 앱보다 먼저 만들기
app.add_dependency(widget)
embed = app.copy_files_build_phases.find { |p| p.name == 'Embed Foundation Extensions' } || app.new_copy_files_build_phase('Embed Foundation Extensions')
embed.dst_subfolder_spec = '13'
bf = embed.add_file_reference(widget.product_reference, true)
bf.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }

proj.save
puts '위젯 대상을 붙였습니다: GalogWidget (kr.galog.app.widget)'
