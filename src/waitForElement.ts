export const waitForElement = (selector: string, timeout = 2_000) =>
  new Promise<HTMLElement>((resolve, reject) => {
    const check = () => {
      const element = document.querySelector<HTMLElement>(selector)
      if (element) {
        observer.disconnect()
        clearTimeout(timerId)
        resolve(element)
      }
    }

    const observer = new MutationObserver(check)
    const timerId = setTimeout(() => {
      observer.disconnect()
      reject(new Error('Not found element match the selector:' + selector))
    }, timeout)
    observer.observe(document, { childList: true, subtree: true })
    check()
  })
