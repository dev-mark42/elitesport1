// ===== Configuración única de Elite Sport =====
// WhatsApp del negocio: código de país (591) + número de 8 dígitos. Aquí llegan TODOS los pedidos.
export const WHATSAPP = '59162072154';

// Supabase: URL del proyecto y clave "publishable" (es pública por diseño; la seguridad la dan las políticas RLS).
export const SUPABASE_URL = 'https://mogyzqznpcpwsuzcujyj.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_3WMaNpvU3F-DJCB4yDEvBA_XVpH88qr';

// Subida de fotos a Dropbox: la hace una función segura de Supabase (el token de Dropbox NUNCA va en el código del sitio).
export const FUNCION_DROPBOX = SUPABASE_URL + '/functions/v1/subir-dropbox';

// Las fotos de Dropbox pesan varios MB. Con esto se sirven reducidas (WebP) por un proxy gratuito de imágenes
// (images.weserv.nl). Si el proxy falla, la app carga automáticamente la imagen original. Pon false para desactivarlo.
export const PROXY_IMAGENES = true;

// Productos por página en el catálogo
export const POR_PAGINA = { movil: 6, escritorio: 12 };

// Tallas disponibles al crear productos (adultos y niños por edad)
export const TALLAS = {
    Adulto: ['S', 'M', 'L', 'XL', 'XXL', '3XL'],
    Niño: ['4', '6', '8', '10', '12', '14', '16']
};
export const ORDEN_TALLAS = [...TALLAS.Adulto, ...TALLAS['Niño']];

// Redes sociales por defecto (el administrador las edita en Panel → Tienda). Las vacías no se muestran.
export const REDES_DEF = { facebook: '', instagram: '', tiktok: '', youtube: '' };
export const RED_INFO = {
    facebook: { n: 'Facebook', ico: 'facebook' }, instagram: { n: 'Instagram', ico: 'instagram' },
    tiktok: { n: 'TikTok', ico: 'tiktok' }, youtube: { n: 'YouTube', ico: 'youtube' }
};

export const LIGAS_DEFECTO = {
    laliga: { n: 'La Liga', logo: 'assets/img/ligas/laliga.png' },
    premier: { n: 'Premier League', logo: 'assets/img/ligas/premier.png' },
    seriea: { n: 'Serie A', logo: 'assets/img/ligas/seriea.png' },
    bundesliga: { n: 'Bundesliga', logo: 'assets/img/ligas/bundesliga.png' },
    argentina: { n: 'Liga Argentina', logo: 'assets/img/ligas/argentina.png' }
};

export const VERSION_CACHE = 'es-cat-v3';
