import { Image as ExpoImage } from "expo-image";
import { Image as NativeImage, Platform, type ImageProps, type ImageRequireSource } from "react-native";

type Props = Pick<ImageProps, "style" | "accessible" | "accessibilityLabel" | "resizeMode" | "fadeDuration"> & {
  source: ImageRequireSource;
  loading?: 'lazy' | 'eager';
  onLoad?: () => void;
  onError?: (message: string) => void;
  onLoadEnd?: () => void;
};

export function Image({ resizeMode, fadeDuration, onError, loading, ...props }: Props) {
  if (Platform.OS !== "web") {
    return <NativeImage {...props} resizeMode={resizeMode} fadeDuration={fadeDuration}
      onError={onError ? (event) => onError(event.nativeEvent.error) : undefined} />;
  }

  // Expo includes the platform and asset hash when resolving Metro's web URLs.
  return <ExpoImage {...props} loading={loading}
    contentFit={resizeMode === "stretch" ? "fill" : resizeMode === "contain" ? "contain" : "cover"}
    transition={fadeDuration ?? 0}
    onError={onError ? (event) => onError(event.error) : undefined}
  />;
}
