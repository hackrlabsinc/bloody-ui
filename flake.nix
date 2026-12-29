{
  description = "UI component library for Blood apps";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    blood-nix = {
      url = "github:grisetio/blood-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = {
    self,
    nixpkgs,
    blood-nix,
  }: let
    inherit (nixpkgs) lib;
    version = lib.head (builtins.match ".*\n    version: \"([^\"]+)\".*" (builtins.readFile ./lib/package.blood));
    forAllSystems = lib.genAttrs (builtins.attrNames blood-nix.packages);

    # What a build or shell needs to compile Blood's `ui` package.
    uiToolchain = system: let
      pkgs = nixpkgs.legacyPackages.${system};
      nativeLibraries = with pkgs; [
        fontconfig
        freetype
        harfbuzz
        libxcb
        libxkbcommon
        wayland
        blood-nix.packages.${system}.blood-ui
      ];
      headers = map (library: "${lib.getDev library}/include") nativeLibraries;

      # Blood only lets a fetched package read system headers that sit beside the
      # compiler (anomalyco/blood#1775), so copy the ones `ui` needs there.
      clang = (blood-nix.lib.${system}.selectBlood {src = ./.;}).cc.overrideAttrs (previous: {
        postFixup =
          previous.postFixup
          + ''
            for headers in ${toString headers}; do
              cp -rL --no-preserve=mode "$headers"/. "$out/include/"
            done
            cp -r "$out"/include/freetype2/. "$out"/include/harfbuzz/. "$out/include/"
          '';
      });
    in
      lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
        # Library outputs only: the `dev` outputs would add refused header paths.
        buildInputs = map lib.getLib nativeLibraries;
        BLOOD_CC = "${clang}/bin/clang";
      };

    # Draws `sans-serif` as Inter and `monospace` as Geist Mono on Linux.
    fontsConf = pkgs:
      pkgs.writeText "bloodyui-fonts.conf" ''
        <?xml version="1.0"?>
        <!DOCTYPE fontconfig SYSTEM "fonts.dtd">
        <fontconfig>
          <include ignore_missing="yes">/etc/fonts/fonts.conf</include>
          <dir>${pkgs.inter}/share/fonts</dir>
          <dir>${pkgs.geist-font}/share/fonts</dir>
          <match target="pattern">
            <test qual="any" name="family"><string>sans-serif</string></test>
            <edit name="family" mode="prepend_first" binding="strong"><string>Inter</string></edit>
          </match>
          <match target="pattern">
            <test qual="any" name="family"><string>monospace</string></test>
            <edit name="family" mode="prepend_first" binding="strong"><string>Geist Mono</string></edit>
          </match>
        </fontconfig>
      '';
  in {
    packages = forAllSystems (system: let
      pkgs = nixpkgs.legacyPackages.${system};
    in {
      default = blood-nix.lib.${system}.buildBloodPackage ({
          pname = "bloodyui-gallery";
          inherit version;
          src = ./.;
          entry = "gallery.main";
          doLint = true;
        }
        // lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
          nativeBuildInputs = [pkgs.makeWrapper];
          postFixup = ''
            for program in "$out"/bin/*; do
              wrapProgram "$program" --set-default FONTCONFIG_FILE ${fontsConf pkgs}
            done
          '';
        }
        // uiToolchain system);

      # The website, with the gallery as WebAssembly.
      site =
        (blood-nix.lib.${system}.buildBloodPackage {
          pname = "bloodyui-site";
          inherit version;
          src = ./.;
          emit = "cdylib";
          target = "wasm32-unknown-unknown";
          doCheck = false;
        }).overrideAttrs {
          buildPhase = "bash www/build.sh \"$TMPDIR/site\"";
          installPhase = "cp -r \"$TMPDIR/site\" \"$out\"";
        };
    });

    checks = forAllSystems (system: {
      inherit (self.packages.${system}) default site;
    });

    apps = forAllSystems (system: let
      pkgs = nixpkgs.legacyPackages.${system};
      dev = pkgs.writeShellApplication {
        name = "bloodyui-dev";
        runtimeInputs = [pkgs.fswatch];
        text = builtins.readFile ./dev.sh;
      };
      shaders = pkgs.writeShellApplication {
        name = "bloodyui-shaders";
        runtimeInputs = [pkgs.wgpu-utils];
        text = "exec web/translate.sh";
      };
      # `nix run .#site` serves the site, and `nix run .#deploy` publishes it.
      wrangler = name: command: description: {
        type = "app";
        program = lib.getExe (pkgs.writeShellApplication {
          name = "bloodyui-${name}";
          runtimeInputs = [pkgs.wrangler];
          text = ''
            if [ ! -f www/wrangler.jsonc ]; then
              echo "Run this from the root of the bloodyui checkout." >&2
              exit 1
            fi
            rm -rf www/dist
            cp -r --no-preserve=mode ${self.packages.${system}.site} www/dist
            cd www
            exec wrangler ${command} "$@"
          '';
        });
        meta.description = description;
      };
    in {
      site = wrangler "site" "dev" "Serve the website";
      deploy = wrangler "deploy" "deploy" "Publish the website";
      dev = {
        type = "app";
        program = lib.getExe dev;
        meta.description = "Open the gallery and rebuild it on every save";
      };
      shaders = {
        type = "app";
        program = lib.getExe shaders;
        meta.description = "Translate the shaders in web for WebGL2";
      };
    });

    devShells = forAllSystems (system: let
      pkgs = nixpkgs.legacyPackages.${system};
    in {
      default = blood-nix.lib.${system}.mkDevShell ({src = ./.;}
        // uiToolchain system
        // lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
          FONTCONFIG_FILE = fontsConf pkgs;
        });
    });

    formatter = forAllSystems (system: blood-nix.formatter.${system});
  };
}
