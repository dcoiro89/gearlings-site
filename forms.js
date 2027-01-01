// The waitlist, free scene, and build photo forms. All three go to the script in google-sheet/Code.gs,
// which saves them in a Google Sheet and puts photos in a Google Drive folder.
{
  // The script's web app address.
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbxSsAYbHC4v1E2ZiXh4wW-Yap4KneTgOW3mfyaFOUVFixbKCoVahajHJv9jLpBA9Gom/exec';
  const CONTACT = 'dan@gearlingworks.com';
  const PHOTO_SIDE = 2000; // longest side, in pixels, of the photo that is sent
  const byId = id => document.getElementById(id);

  // Sends one form and shows what happened. `prepare` can add fields first; `thanks` gives the closing words.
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
        const data = new URLSearchParams(new FormData(form));
        data.set('form', kind);
        if (prepare) await prepare(data);
        const response = await fetch(ENDPOINT, { method: 'POST', body: data });
        const result = await response.json();
        // An older copy of the script doesn't know the newer forms, so it doesn't name them in its answer.
        if (result.ok && (kind === 'waitlist' || result.form === kind)) {
          say('');
          thanks(say, form);
          form.reset();
        } else if (result.error === 'email') {
          say("That email address doesn't look right. Please check it and try again.");
        } else if (result.error === 'full') {
          say("We've had a lot of photos today. Please try again tomorrow.");
        } else {
          throw new Error('Not saved');
        }
      } catch (error) {
        say(error.forPerson || "Something went wrong and we couldn't confirm it was saved. Please try again, or email " + CONTACT + '.');
      } finally {
        button.disabled = false;
      }
    });
  };

  connect('full', 'w-msg', 'waitlist', {
    thanks: say => say("Thanks, you're on the list! We'll email you when camps open."),
  });

  connect('scene', 's-msg', 'scene', {
    thanks: say => {
      const scene = byId('s-pick').selectedOptions[0];
      const pdf = scene.dataset.pdf;
      if (!pdf) {
        say(`Thanks! We'll email you when the ${scene.value} is ready to print.`);
        return;
      }
      say(`Thanks! Your ${scene.value} is downloading. `);
      const link = document.createElement('a');
      link.href = pdf;
      link.download = '';
      link.textContent = 'Download it again';
      byId('s-msg').append(link);
      link.click();
    },
  });

  connect('build', 'b-msg', 'build', {
    prepare: async data => data.set('photo', await shrink(byId('b-photo').files[0])),
    thanks: say => say('Thanks for sharing! We got your photo.'),
  });

  // Redraws the photo as a smaller JPEG. This also drops hidden details such as where it was taken.
  async function shrink(file) {
    let picture;
    try {
      picture = await createImageBitmap(file);
    } catch {
      throw Object.assign(new Error('Unreadable photo'), {
        forPerson: "We couldn't open that photo. Please try a JPG or PNG.",
      });
    }
    const scale = Math.min(1, PHOTO_SIDE / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
  }
}
