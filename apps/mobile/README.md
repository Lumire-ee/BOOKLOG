# BookLog Mobile (React Native / Expo)

BookLog의 iOS·Android(스마트폰 및 태블릿) 네이티브 앱 전용 독립 저장소입니다.  
기존 웹 앱과 동일한 `backend/` Express API 및 Supabase(DB·Auth·Storage)를 공유합니다.

## 예정 스택 (Best Practice)
- **Framework / Routing**: Expo + Expo Router (네이티브 Stack / Tab 네비게이션, `supportsTablet: true`)
- **Styling**: NativeWind v4 (웹 BookLog 라이트/다크 디자인 토큰 이식)
- **Data / Auth**: `@tanstack/react-query`, `@supabase/supabase-js`, `expo-secure-store`
- **Performance / Native UX**: `@shopify/flash-list`, `expo-image`, `@gorhom/bottom-sheet`, `react-native-reanimated`, `expo-haptics`, `expo-location`

## 착수 시 초기화 명령
```bash
npx create-expo-app@latest . --template tabs
```
