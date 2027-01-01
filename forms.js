// The waitlist and free scene forms. Both go to the script in google-sheet/Code.gs, which saves them in a Google Sheet.
{
  // The script's web app address.
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwqbvAuDqFsStImMNZWsUP0waNYarHpkPxfKqCfKdN-u1Q7ZWbVjUhtVC02p9r8CBnv/exec';
  const CONTACT = 'dan@gearlingworks.com';
  const byId = id => document.getElementById(id);

  // Sends one form and shows what happened. `thanks` gives the closing words.
  const connect = (id, messageId, kind, { thanks }) => {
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
        const response = await fetch(ENDPOINT, { method: 'POST', body: data });
        const result = await response.json();
        // An older copy of the script doesn't know the free scene form, so it doesn't name it in its answer.
        if (result.ok && (kind === 'waitlist' || result.form === kind)) {
          say('');
          thanks(say, form);
          form.reset();
        } else if (result.error === 'email') {
          say("That email address doesn't look right. Please check it and try again.");
        } else {
          throw new Error('Not saved');
        }
      } catch {
        say("Something went wrong and we couldn't confirm it was saved. Please try again, or email " + CONTACT + '.');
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
      say(`Thanks! Your ${scene.value} is downloading. `);
      const link = document.createElement('a');
      link.href = scene.dataset.pdf;
      link.download = '';
      link.textContent = 'Download it again';
      byId('s-msg').append(link);
      link.click();
    },
  });
}
