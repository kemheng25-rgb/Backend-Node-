import { DataTypes, Model, Optional } from 'sequelize';
import bcrypt from 'bcryptjs';
import { sequelize } from '../config/database';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BANNED';

export interface UserAttributes {
  id: number;
  name: string;
  email: string;
  phone: string;
  age: number;
  status: UserStatus;
  password: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type UserCreationAttributes = Optional<UserAttributes, 'id' | 'status' | 'createdAt' | 'updatedAt'>;

export type UserResponse = Omit<UserAttributes, 'password'>;

class User extends Model<UserAttributes, UserCreationAttributes> implements UserAttributes {
  declare id: number;
  declare name: string;
  declare email: string;
  declare phone: string;
  declare age: number;
  declare status: UserStatus;
  declare password: string;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;

  toJSON(): UserResponse {
    const { password, ...rest } = this.get() as UserAttributes;
    return rest;
  }

  comparePassword(candidate: string): Promise<boolean> {
    return bcrypt.compare(candidate, this.password);
  }
}

User.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        len: [2, 100],
      },
    },
    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    age: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 0,
        max: 150,
      },
    },
    status: {
      type: DataTypes.ENUM('ACTIVE', 'INACTIVE', 'BANNED'),
      allowNull: false,
      defaultValue: 'ACTIVE',
    },
    password: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        len: [8, 200],
      },
    },
  },
  {
    sequelize,
    tableName: 'users',
    timestamps: true,
    underscored: false,
    hooks: {
      beforeSave: async (user: User) => {
        if (user.changed('password')) {
          user.password = await bcrypt.hash(user.password, 10);
        }
      },
    },
  }
);

export default User;
