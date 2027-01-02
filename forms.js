// The site's forms. They all go to the script in google-sheet/Code.gs, which saves them in a Google Sheet.
// Each one sends a "form" value, so the rows can be told apart: reserve or build.
{
  // The script's web app address.
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwqbvAuDqFsStImMNZWsUP0waNYarHpkPxfKqCfKdN-u1Q7ZWbVjUhtVC02p9r8CBnv/exec';
  const CONTACT = 'dan@gearlingworks.com';
  const PHOTO_MAX_SIDE = 1600; // pixels
  const byId = id => document.getElementById(id);

  const ERRORS = {
    email: "That email address doesn't look right. Please check it and try again.",
    photo: "We couldn't read that photo. Please try a different one, such as a JPEG.",
    permission: 'Please tick the parent or guardian box first.',
    full: "We've had a lot of photos today. Please try again tomorrow.",
  };

  // Sends one form and shows what happened. `prepare` can change what is sent, `thanks` gives the closing words.
  const connect = (id, messageId, kind, { prepare, thanks }) => {
    byId(id).addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.target;
      const button = form.querySelector('button');
      const say = text => {
        byId(messageId).textContent = text;
        byId(messageId).hidden = false;
      };

      button.disabled = true;
      say('Sending...');
      try {
        const fields = new FormData(form);
        if (prepare) await prepare(fields);
        const data = new URLSearchParams(fields);
        data.set('form', kind);
        const response = await fetch(ENDPOINT, { method: 'POST', body: data });
        const result = await response.json();
        // The script names the form it saved. An older copy of the script doesn't know these forms.
        if (result.ok && result.form === kind) {
          thanks(say, fields);
          form.reset();
        } else {
          throw new Error(result.error);
        }
      } catch (error) {
        say(
          ERRORS[error.message] ||
            `Something went wrong and we couldn't confirm it was saved. Please try again, or email ${CONTACT}.`,
        );
      } finally {
        button.disabled = false;
      }
    });
  };

  // Where the visitor came from: the utm_ parts of the page's address, and the page before this one.
  const address = new URLSearchParams(location.search);
  const reserve = byId('full').elements;
  for (const name of ['utm_source', 'utm_medium', 'utm_campaign']) reserve[name].value = address.get(name) || '';
  reserve.referrer.value = document.referrer;

  connect('full', 'w-msg', 'reserve', {
    thanks: say => say("You're on the list for first pick of dates. Nothing is charged."),
  });

  // Makes a smaller JPEG in the browser. This also leaves out hidden details such as where the photo was taken.
  const shrink = async file => {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const pen = canvas.getContext('2d');
      pen.fillStyle = '#fff'; // JPEGs can't be see-through
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
    } catch {
      throw new Error('photo');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  connect('build', 'b-msg', 'build', {
    prepare: async fields => fields.set('photo', await shrink(fields.get('photo'))),
    thanks: say => say('Thanks for sharing! We got your build.'),
  });

  // Phones: close the menu after a tap.
  byId('menu').addEventListener('click', e => {
    if (e.target.closest('a')) byId('menu').open = false;
  });
}
