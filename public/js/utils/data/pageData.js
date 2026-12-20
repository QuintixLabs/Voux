/*
  public/js/utils/data/pageData.js

  Uses the answers that came with the page instead of asking again.
*/

(() => {
  const element = document.getElementById('pageData');
  if (!element) return;
  let answers = JSON.parse(element.textContent);
  element.remove();

  const realFetch = window.fetch;
  const stop = () => {
    answers = {};
    if (window.fetch === useAnswers) window.fetch = realFetch;
  };

  function useAnswers(url, options = {}) {
    const isRead = (options.method || 'GET') === 'GET';
    // something gets changed, so the answers are old now
    if (!isRead) stop();
    if (isRead && typeof url === 'string' && Object.hasOwn(answers, url)) {
      return Promise.resolve(Response.json(answers[url]));
    }
    return realFetch.call(window, url, options);
  }

  window.fetch = useAnswers;
  // only for starting the page
  window.addEventListener('load', () => setTimeout(stop, 1000), { once: true });
})();
