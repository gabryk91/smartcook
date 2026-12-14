AppSettingsPage({
  build(props) {
    const storage = props.settingsStorage
    const field = (label, key, placeholder) => TextInput({
      label,
      placeholder,
      value: storage.getItem(key) || '',
      onChange: value => storage.setItem(key, value)
    })
    return Section({ title: 'SmartCook' }, [
      Text({ paragraph: true }, 'Usa HTTPS e una password per app Nextcloud dedicata. Le credenziali sono conservate nelle impostazioni di Zepp sul telefono.'),
      field('Indirizzo Nextcloud', 'server', 'https://cloud.example.it'),
      field('Nome utente', 'username', 'utente'),
      field('Password per app', 'appPassword', 'Password dedicata Nextcloud'),
      field('Ricerca ricette', 'search', 'Titolo o descrizione'),
      field('Categoria', 'category', 'Nome esatto della categoria')
    ])
  }
})
