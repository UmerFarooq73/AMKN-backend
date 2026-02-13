import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { User } from './user';
import { Language } from './language';

export class UserLanguage extends Model<InferAttributes<UserLanguage>, InferCreationAttributes<UserLanguage>> {
  declare userLanguageId?: CreationOptional<number>;
  declare userId: ForeignKey<User['userId']>;
  declare user: NonAttribute<User>;
  declare languageId: ForeignKey<Language['languageId']>;
  declare language: NonAttribute<Language>;
  declare level?: CreationOptional<string>;
}

export function initializeUserLanguage(sequelize: Sequelize) {
  UserLanguage.init(
    {
      userLanguageId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      languageId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      level: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'user_languages',
      sequelize,
    },
  );
}

export function establishRelationsUserLanguage() {
  // LanguageId fieldType.code : AAA ONETOMANY

  UserLanguage.belongsTo(Language, {
    foreignKey: 'languageId',
    as: 'language',
  });

  Language.hasMany(UserLanguage, {
    sourceKey: 'languageId',
    foreignKey: 'languageId',
    as: 'userLanguages',
  });

  // UserId fieldType.code : AAA ONETOMANY

  UserLanguage.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
  });

  User.hasMany(UserLanguage, {
    sourceKey: 'userId',
    foreignKey: 'userId',
    as: 'userLanguages',
  });
}
