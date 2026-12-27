import { useTako } from '../components/Tako'
import { useTakoStore } from '../store'

// The hovered or focused row, keyboard and pointer share one cursor
export const useCursor = (
  path: string,
  virtualPath: string,
  onEnter = () => {},
) => {
  const { repository } = useTako()
  const onHoverFile = useTakoStore((state) => state.onHoverFile)
  const isCursor = useTakoStore(
    ({ hoveredFile }) =>
      hoveredFile?.virtualPath === virtualPath &&
      hoveredFile.repository === repository,
  )

  const moveCursor = () => {
    if (!isCursor) {
      onHoverFile({ path, repository, virtualPath })
      onEnter()
    }
  }
  const handlePointer = () => {
    if (!useTakoStore.getState().isKeyboardCursor) {
      moveCursor()
    }
  }

  return {
    isCursor,
    cursorProps: {
      tabIndex: isCursor ? 0 : -1,
      onFocus: moveCursor,
      onPointerEnter: handlePointer,
      onPointerMove: handlePointer,
    },
  }
}
