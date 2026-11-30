import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import {
  Keyboard,
  Platform,
  TextInput,
} from "react-native";

// Mantém o campo em edição visível quando o teclado abre ou o foco muda.
export function useKeyboardScroll(
  scrollRef: RefObject<ScrollViewInstance | null>,
  offsetRef?: RefObject<number>,
) {
  const localOffset = useRef(0);
  const keyboardTop = useRef(Number.POSITIVE_INFINITY);
  const currentOffset = offsetRef ?? localOffset;

  const revealFocusedInput = useCallback(() => {
    if (Platform.OS === "web") return;

    const focused = TextInput.State.currentlyFocusedInput();
    const container = scrollRef.current?.getNativeScrollRef();
    if (!focused || !container) return;

    focused.measureInWindow((_x, fieldY, _w, fieldHeight) => {
      container.measureInWindow((_sx, scrollY, _sw, scrollHeight) => {
        const bottom = Math.min(scrollY + scrollHeight, keyboardTop.current) - 20;
        const overflow = fieldY + fieldHeight - bottom;
        const above = fieldY - scrollY - 16;
        if (overflow > 0) {
          scrollRef.current?.scrollTo({
            y: Math.max(0, currentOffset.current + overflow),
            animated: true,
          });
        } else if (above < 0) {
          scrollRef.current?.scrollTo({
            y: Math.max(0, currentOffset.current + above),
            animated: true,
          });
        }
      });
    });
  }, [currentOffset, scrollRef]);

  const onInputFocus = useCallback(() => {
    if (Platform.OS === "web") return;
    requestAnimationFrame(revealFocusedInput);
    setTimeout(revealFocusedInput, 300);
  }, [revealFocusedInput]);

  useEffect(() => {
    if (Platform.OS === "web") return;

    const show = Keyboard.addListener("keyboardDidShow", (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      requestAnimationFrame(revealFocusedInput);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      keyboardTop.current = Number.POSITIVE_INFINITY;
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [revealFocusedInput]);

  const onScroll = useCallback((event: {
    nativeEvent: { contentOffset: { y: number } };
  }) => {
    currentOffset.current = event.nativeEvent.contentOffset.y;
  }, [currentOffset]);

  return { onInputFocus, onScroll };
}
