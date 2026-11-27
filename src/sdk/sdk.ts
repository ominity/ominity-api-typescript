
import { ClientSDK } from "../lib/sdks.js";
import { Cms } from "./cms/index.js";
import { Channels } from "./channels/index.js";
import { Commerce } from "./commerce/index.js";
import { Http } from "./http.js";
import { Localization } from "./localization/index.js";
import { Me } from "./me.js";
import { OAuth2 } from "./oauth2.js";
import { Settings } from "./settings/index.js";
import { Users } from "./users/index.js";
import { Admins } from "./admins.js";
import { Tracking } from "./tracking/index.js";
import { MediaLibrary } from "./media-library.js";
import { Translations } from "./translations.js";
import { GraphQL } from "./graphql.js";
import { Workflows } from "./workflows.js";
import type { SDKOptions } from "../lib/config.js";
import type {
  OminityModuleInput,
  OminityModules,
} from "./modules.js";

export type OminityOptions = SDKOptions & {
  modules?: Array<OminityModuleInput<Ominity>> | undefined;
};

export class Ominity extends ClientSDK {
  public readonly modules: OminityModules = {} as OminityModules;

  constructor(options: OminityOptions = {}) {
    const { modules, ...sdkOptions } = options;
    super(sdkOptions);

    if (modules) {
      for (const mod of modules) {
        this.use(mod);
      }
    }
  }

  use(mod: OminityModuleInput<Ominity>): this {
    const moduleDef = typeof mod === "function" ? mod() : mod;
    (this.modules as Record<string, unknown>)[moduleDef.name] = moduleDef
      .init(this);
    return this;
  }

  private _commerce?: Commerce;
  get commerce(): Commerce {
    return (this._commerce ??= new Commerce(this._options));
  }

  private _cms?: Cms;
  get cms(): Cms {
    return (this._cms ??= new Cms(this._options));
  }

  private _channels?: Channels;
  get channels(): Channels {
    return (this._channels ??= new Channels(this._options));
  }

  private _settings?: Settings;
  get settings(): Settings {
    return (this._settings ??= new Settings(this._options));
  }

  private _http?: Http;
  get http(): Http {
    return (this._http ??= new Http(this._options));
  }

  private _tracking?: Tracking;
  get tracking(): Tracking {
    return (this._tracking ??= new Tracking(this.http));
  }

  private _localization?: Localization;
  get localization(): Localization {
    return (this._localization ??= new Localization(this._options));
  }

  private _oauth2?: OAuth2;
  get oauth2(): OAuth2 {
    return (this._oauth2 ??= new OAuth2(this._options));
  }

  private _me?: Me;
  get me(): Me {
    return (this._me ??= new Me(this._options));
  }

  private _users?: Users;
  get users(): Users {
    return (this._users ??= new Users(this._options));
  }

  private _admins?: Admins;
  get admins(): Admins {
    return (this._admins ??= new Admins(this._options));
  }

  private _mediaLibrary?: MediaLibrary;
  get mediaLibrary(): MediaLibrary {
    return (this._mediaLibrary ??= new MediaLibrary(this._options));
  }

  private _translations?: Translations;
  get translations(): Translations {
    return (this._translations ??= new Translations(this._options));
  }

  private _graphql?: GraphQL;
  /** GraphQL (`POST /graphql`); needs an API key. */
  get graphql(): GraphQL {
    return (this._graphql ??= new GraphQL(this._options));
  }

  private _workflows?: Workflows;
  get workflows(): Workflows {
    return (this._workflows ??= new Workflows(this._options));
  }

  protected override _propagateLanguage(language: string | undefined): void {
    this._commerce?.setLanguage(language);
    this._cms?.setLanguage(language);
    this._channels?.setLanguage(language);
    this._settings?.setLanguage(language);
    this._http?.setLanguage(language);
    this._localization?.setLanguage(language);
    this._oauth2?.setLanguage(language);
    this._me?.setLanguage(language);
    this._users?.setLanguage(language);
    this._admins?.setLanguage(language);
    this._mediaLibrary?.setLanguage(language);
    this._translations?.setLanguage(language);
    this._graphql?.setLanguage(language);
    this._workflows?.setLanguage(language);
  }
}
